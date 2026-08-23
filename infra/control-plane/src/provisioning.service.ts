/**
 * provisioning.service.ts
 * Factory HRMS — Control Plane · Tenant Provisioning Service
 *
 * Handles the full lifecycle of a tenant:
 *   register → provision → activate → upgrade → migrate → suspend → delete
 *
 * Dependencies:
 *   @kubernetes/client-node   — K8s API
 *   @helmify/helm-client      — Helm SDK (or child_process helm CLI)
 *   @aws-sdk/client-secrets-manager
 *   @aws-sdk/client-route-53
 *   pg                        — Control Plane DB
 *   nodemailer                — Welcome / alert emails
 */

import * as k8s from '@kubernetes/client-node';
import { execSync, execFileSync } from 'child_process';
import {
  SecretsManagerClient,
  CreateSecretCommand,
  DeleteSecretCommand,
} from '@aws-sdk/client-secrets-manager';
import {
  Route53Client,
  ChangeResourceRecordSetsCommand,
} from '@aws-sdk/client-route-53';
import { Pool } from 'pg';
import crypto from 'crypto';

// ─── Types ────────────────────────────────────────────────────────────────────

export type Plan = 'TRIAL' | 'STARTER' | 'PROFESSIONAL' | 'ENTERPRISE';
export type Tier = 'POOL' | 'SILO';
export type ProvisionStatus =
  | 'PENDING'
  | 'PROVISIONING'
  | 'ACTIVE'
  | 'SUSPENDED'
  | 'DEPROVISIONING'
  | 'DELETED';

export interface RegisterTenantInput {
  companyName: string;
  adminEmail: string;
  adminName: string;
  countryCode: string;
  employeeCount?: number;
  plan: Plan;
  preferredSlug?: string;
}

export interface TenantRecord {
  id: string;
  slug: string;
  companyName: string;
  adminEmail: string;
  adminName: string;
  plan: Plan;
  tier: Tier;
  provisionStatus: ProvisionStatus;
  k8sNamespace: string | null;
  dbName: string | null;
  appUrl: string | null;
  helmReleaseName: string | null;
  helmChartVersion: string | null;
  createdAt: Date;
  activatedAt: Date | null;
}

export interface ProvisionResult {
  success: boolean;
  tenantId: string;
  slug: string;
  appUrl: string;
  durationMs: number;
  error?: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const BASE_DOMAIN = process.env.BASE_DOMAIN ?? 'hrms.com';
const HELM_CHART_PATH = process.env.HELM_CHART_PATH ?? './helm/hrms-tenant';
const HELM_CHART_VERSION = process.env.HELM_CHART_VERSION ?? '1.0.0';
const APP_IMAGE_TAG = process.env.APP_IMAGE_TAG ?? '2.1.4';
const AWS_REGION = process.env.AWS_REGION ?? 'ap-southeast-1';
const ROUTE53_ZONE_ID = process.env.ROUTE53_ZONE_ID ?? '';
const S3_BACKUP_BUCKET = process.env.S3_BACKUP_BUCKET ?? 'hrms-backups';
const SMTP_FROM = process.env.SMTP_FROM ?? 'noreply@hrms.com';
const PLAN_TO_TIER: Record<Plan, Tier> = {
  TRIAL: 'POOL',
  STARTER: 'POOL',
  PROFESSIONAL: 'SILO',
  ENTERPRISE: 'SILO',
};

// ─── Clients ──────────────────────────────────────────────────────────────────

const kubeConfig = new k8s.KubeConfig();
kubeConfig.loadFromDefault();
const k8sCoreApi = kubeConfig.makeApiClient(k8s.CoreV1Api);
const k8sAppsApi = kubeConfig.makeApiClient(k8s.AppsV1Api);

const secretsClient = new SecretsManagerClient({ region: AWS_REGION });
const route53Client = new Route53Client({ region: 'us-east-1' }); // Route53 is global
const dbPool = new Pool({ connectionString: process.env.CONTROL_PLANE_DB_URL });

// ─── Slug Utilities ───────────────────────────────────────────────────────────

function sanitizeSlug(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
}

async function generateUniqueSlug(preferred: string): Promise<string> {
  const base = sanitizeSlug(preferred);
  const { rows } = await dbPool.query(
    'SELECT slug FROM tenants WHERE slug = $1',
    [base]
  );
  if (rows.length === 0) return base;
  // Append random suffix if taken
  const suffix = crypto.randomBytes(2).toString('hex');
  return `${base.slice(0, 36)}-${suffix}`;
}

function generateSecurePassword(length = 32): string {
  return crypto
    .randomBytes(Math.ceil(length * 0.75))
    .toString('base64')
    .slice(0, length)
    .replace(/[+/=]/g, 'x');
}

// ─── Event Logger ─────────────────────────────────────────────────────────────

async function logEvent(
  tenantId: string,
  eventType: string,
  payload?: Record<string, unknown>,
  error?: string,
  actor = 'system'
): Promise<void> {
  await dbPool.query(
    `INSERT INTO provisioning_events (tenant_id, event_type, payload, error, actor)
     VALUES ($1, $2, $3, $4, $5)`,
    [tenantId, eventType, payload ? JSON.stringify(payload) : null, error ?? null, actor]
  );
}

// ─── Status Updater ───────────────────────────────────────────────────────────

async function updateTenantStatus(
  tenantId: string,
  fields: Partial<{
    provisionStatus: ProvisionStatus;
    k8sNamespace: string;
    dbName: string;
    appUrl: string;
    helmReleaseName: string;
    helmChartVersion: string;
    activatedAt: Date;
    suspendedAt: Date;
    deletedAt: Date;
    provisionError: string;
    provisionCompletedAt: Date;
  }>
): Promise<void> {
  const sets: string[] = [];
  const values: unknown[] = [];
  let idx = 1;

  const colMap: Record<string, string> = {
    provisionStatus: 'provision_status',
    k8sNamespace: 'k8s_namespace',
    dbName: 'db_name',
    appUrl: 'app_url',
    helmReleaseName: 'helm_release_name',
    helmChartVersion: 'helm_chart_version',
    activatedAt: 'activated_at',
    suspendedAt: 'suspended_at',
    deletedAt: 'deleted_at',
    provisionError: 'provision_error',
    provisionCompletedAt: 'provision_completed_at',
  };

  for (const [key, value] of Object.entries(fields)) {
    const col = colMap[key];
    if (col) {
      sets.push(`${col} = $${idx++}`);
      values.push(value);
    }
  }

  if (sets.length === 0) return;
  values.push(tenantId);
  await dbPool.query(
    `UPDATE tenants SET ${sets.join(', ')} WHERE id = $${idx}`,
    values
  );
}

// ─── Step 1: Validate & Reserve ───────────────────────────────────────────────

async function reserveTenant(
  input: RegisterTenantInput
): Promise<TenantRecord> {
  const slug = await generateUniqueSlug(
    input.preferredSlug ?? input.companyName
  );
  const tier = PLAN_TO_TIER[input.plan];
  const appUrl = `https://${slug}.${BASE_DOMAIN}`;

  const { rows } = await dbPool.query(
    `INSERT INTO tenants
       (slug, company_name, admin_email, admin_name, country_code,
        employee_count, plan, tier, app_url, provision_status, provision_started_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'PROVISIONING',now())
     RETURNING *`,
    [
      slug,
      input.companyName,
      input.adminEmail,
      input.adminName,
      input.countryCode,
      input.employeeCount ?? null,
      input.plan,
      tier,
      appUrl,
    ]
  );

  return rows[0] as TenantRecord;
}

// ─── Step 2: Create Kubernetes Namespace ──────────────────────────────────────

async function createNamespace(tenant: TenantRecord): Promise<void> {
  const namespaceName = `tenant-${tenant.slug}`;

  await k8sCoreApi.createNamespace({
    metadata: {
      name: namespaceName,
      labels: {
        'app.kubernetes.io/managed-by': 'hrms-control-plane',
        'app.kubernetes.io/part-of': 'hrms-saas',
        'hrms.io/tenant-slug': tenant.slug,
        'hrms.io/tenant-id': tenant.id,
        'hrms.io/tier': tenant.tier.toLowerCase(),
        'hrms.io/plan': tenant.plan.toLowerCase(),
      },
      annotations: {
        'hrms.io/provisioned-at': new Date().toISOString(),
        'hrms.io/tenant-id': tenant.id,
      },
    },
  });

  await updateTenantStatus(tenant.id, { k8sNamespace: namespaceName });
  await logEvent(tenant.id, 'NS_CREATED', { namespace: namespaceName });
}

// ─── Step 3: Store Secrets in AWS Secrets Manager ─────────────────────────────

async function createSecrets(tenant: TenantRecord): Promise<void> {
  const dbPassword = generateSecurePassword(32);
  const appSecret = generateSecurePassword(64);

  await secretsClient.send(
    new CreateSecretCommand({
      Name: `/hrms/tenants/${tenant.slug}/db-password`,
      SecretString: dbPassword,
      Tags: [
        { Key: 'hrms:tenant-slug', Value: tenant.slug },
        { Key: 'hrms:tenant-id', Value: tenant.id },
        { Key: 'Environment', Value: 'production' },
      ],
    })
  );

  await secretsClient.send(
    new CreateSecretCommand({
      Name: `/hrms/tenants/${tenant.slug}/app-secret`,
      SecretString: appSecret,
      Tags: [
        { Key: 'hrms:tenant-slug', Value: tenant.slug },
        { Key: 'hrms:tenant-id', Value: tenant.id },
      ],
    })
  );

  await logEvent(tenant.id, 'SECRETS_CREATED', {
    paths: [
      `/hrms/tenants/${tenant.slug}/db-password`,
      `/hrms/tenants/${tenant.slug}/app-secret`,
    ],
  });
}

// ─── Step 4: Install Helm Release ─────────────────────────────────────────────

async function installHelmRelease(tenant: TenantRecord): Promise<void> {
  const releaseName = `hrms-${tenant.slug}`;
  const namespace = `tenant-${tenant.slug}`;
  const valuesFile = `${HELM_CHART_PATH}/values-${tenant.plan.toLowerCase()}.yaml`;

  const helmArgs = [
    'install',
    releaseName,
    HELM_CHART_PATH,
    '--namespace', namespace,
    '--create-namespace',  // safety: namespace should already exist
    '--values', valuesFile,
    '--set', `tenant.slug=${tenant.slug}`,
    '--set', `tenant.id=${tenant.id}`,
    '--set', `tenant.appUrl=${tenant.appUrl}`,
    '--set', `tenant.plan=${tenant.plan}`,
    '--set', `tenant.tier=${tenant.tier}`,
    '--set', `image.tag=${APP_IMAGE_TAG}`,
    '--set', `externalSecrets.secretStoreName=aws-secretsmanager`,
    '--set', `postgres.backup.s3Bucket=${S3_BACKUP_BUCKET}`,
    '--version', HELM_CHART_VERSION,
    '--wait',
    '--timeout', '5m',
    '--atomic',    // rollback on failure
  ];

  execFileSync('helm', helmArgs, { stdio: 'pipe' });

  await updateTenantStatus(tenant.id, {
    helmReleaseName: releaseName,
    helmChartVersion: HELM_CHART_VERSION,
    dbName: `hrms_${tenant.slug.replace(/-/g, '_')}`,
  });

  await logEvent(tenant.id, 'HELM_INSTALLED', {
    releaseName,
    chartVersion: HELM_CHART_VERSION,
    imageTag: APP_IMAGE_TAG,
  });
}

// ─── Step 5: Wait for DNS Propagation ────────────────────────────────────────

async function waitForDns(
  hostname: string,
  timeoutMs = 60_000
): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const { Resolver } = await import('dns').then(m => m.promises);
      await Resolver.prototype.resolve4.call(new Resolver(), hostname);
      return; // DNS resolved
    } catch {
      await new Promise(r => setTimeout(r, 3000));
    }
  }
  // DNS propagation is async — log warning but don't fail provisioning
  console.warn(`DNS for ${hostname} not yet propagated after ${timeoutMs}ms`);
}

// ─── Step 6: Health Check ─────────────────────────────────────────────────────

async function waitForHealthy(
  appUrl: string,
  timeoutMs = 120_000
): Promise<void> {
  const healthUrl = `${appUrl}/health/ready`;
  const start = Date.now();

  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(healthUrl, { signal: AbortSignal.timeout(5000) });
      if (res.ok) return;
    } catch {
      // Not ready yet
    }
    await new Promise(r => setTimeout(r, 5000));
  }

  throw new Error(
    `Tenant app at ${healthUrl} did not become healthy within ${timeoutMs}ms`
  );
}

// ─── Step 7: Send Welcome Email ───────────────────────────────────────────────

async function sendWelcomeEmail(tenant: TenantRecord): Promise<void> {
  // In production: use nodemailer + SES or Postmark
  console.log(`[EMAIL] Sending welcome email to ${tenant.adminEmail}`);
  console.log(`  Subject: Your Factory HRMS is ready — ${tenant.companyName}`);
  console.log(`  URL: ${tenant.appUrl}`);
  console.log(`  Login: ${tenant.adminEmail}`);
  // Actual email template would be rendered via a template engine (Handlebars/MJML)
}

// ─── MAIN: registerAndProvision ───────────────────────────────────────────────

export async function registerAndProvision(
  input: RegisterTenantInput
): Promise<ProvisionResult> {
  const startTime = Date.now();
  let tenant: TenantRecord | null = null;

  try {
    // STEP 1 — Reserve
    tenant = await reserveTenant(input);
    await logEvent(tenant.id, 'PROVISION_STARTED', { plan: input.plan, tier: PLAN_TO_TIER[input.plan] });

    if (tenant.tier === 'SILO') {
      // STEP 2 — Namespace
      await createNamespace(tenant);

      // STEP 3 — Secrets
      await createSecrets(tenant);

      // STEP 4 — Helm (provisions DB + app + ingress + TLS internally)
      await installHelmRelease(tenant);

      // STEP 5 — DNS (ExternalDNS handles this from Ingress annotation, just wait)
      const hostname = `${tenant.slug}.${BASE_DOMAIN}`;
      await waitForDns(hostname);
      await logEvent(tenant.id, 'DNS_CONFIGURED', { hostname });
    } else {
      // POOL TIER — add tenant to shared deployment via DB row + config reload
      await logEvent(tenant.id, 'POOL_SLOT_ASSIGNED', { poolNamespace: 'tenant-pool' });
      // Shared pool doesn't need K8s namespace provisioning
    }

    // STEP 6 — Health check
    await waitForHealthy(tenant.appUrl!);
    await logEvent(tenant.id, 'HEALTH_CHECK_PASSED', { url: tenant.appUrl });

    // STEP 7 — Activate
    await updateTenantStatus(tenant.id, {
      provisionStatus: 'ACTIVE',
      activatedAt: new Date(),
      provisionCompletedAt: new Date(),
    });
    await logEvent(tenant.id, 'PROVISION_COMPLETE', {
      durationMs: Date.now() - startTime,
    });

    // STEP 8 — Welcome email
    await sendWelcomeEmail(tenant);

    return {
      success: true,
      tenantId: tenant.id,
      slug: tenant.slug,
      appUrl: tenant.appUrl!,
      durationMs: Date.now() - startTime,
    };
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);

    if (tenant) {
      await updateTenantStatus(tenant.id, {
        provisionStatus: 'PENDING', // allow retry
        provisionError: errorMessage,
      });
      await logEvent(tenant.id, 'PROVISION_FAILED', undefined, errorMessage);
    }

    console.error('[PROVISIONING ERROR]', errorMessage);

    return {
      success: false,
      tenantId: tenant?.id ?? '',
      slug: tenant?.slug ?? '',
      appUrl: tenant?.appUrl ?? '',
      durationMs: Date.now() - startTime,
      error: errorMessage,
    };
  }
}

// ─── upgradePlan ──────────────────────────────────────────────────────────────

export async function upgradePlan(
  slug: string,
  newPlan: Plan,
  actor: string
): Promise<void> {
  const { rows } = await dbPool.query(
    'SELECT * FROM tenants WHERE slug = $1',
    [slug]
  );
  if (rows.length === 0) throw new Error(`Tenant not found: ${slug}`);
  const tenant = rows[0] as TenantRecord;

  const newTier = PLAN_TO_TIER[newPlan];
  const needsMigration = tenant.tier === 'POOL' && newTier === 'SILO';

  await dbPool.query(
    'UPDATE tenants SET plan = $1 WHERE id = $2',
    [newPlan, tenant.id]
  );
  await logEvent(tenant.id, 'PLAN_UPGRADED', {
    from: tenant.plan,
    to: newPlan,
    migrationRequired: needsMigration,
  }, undefined, actor);

  if (needsMigration) {
    await migratePoolToSilo(tenant);
  } else {
    // Same tier — just update Helm values
    const namespace = tenant.k8sNamespace ?? `tenant-${slug}`;
    execFileSync('helm', [
      'upgrade', `hrms-${slug}`, HELM_CHART_PATH,
      '--namespace', namespace,
      '--set', `tenant.plan=${newPlan}`,
      '--values', `${HELM_CHART_PATH}/values-${newPlan.toLowerCase()}.yaml`,
      '--reuse-values',
      '--wait',
      '--timeout', '3m',
    ], { stdio: 'pipe' });
    await logEvent(tenant.id, 'HELM_UPGRADED', { newPlan }, undefined, actor);
  }
}

// ─── migratePoolToSilo ────────────────────────────────────────────────────────

async function migratePoolToSilo(tenant: TenantRecord): Promise<void> {
  await logEvent(tenant.id, 'MIGRATION_STARTED', { from: 'POOL', to: 'SILO' });

  // 1. Create silo infrastructure (reuse provisioning steps)
  const siloTenant: TenantRecord = { ...tenant, tier: 'SILO' };
  await createNamespace(siloTenant);
  await createSecrets(siloTenant);
  await installHelmRelease(siloTenant);

  // 2. Verify health before DNS cutover
  await waitForHealthy(tenant.appUrl!);

  // 3. Update tier in registry
  await dbPool.query(
    'UPDATE tenants SET tier = $1 WHERE id = $2',
    ['SILO', tenant.id]
  );

  // 4. Remove from pool (pool deployment handles via config reload)
  await logEvent(tenant.id, 'MIGRATED_TO_SILO', {
    namespace: `tenant-${tenant.slug}`,
  });
}

// ─── suspendTenant ────────────────────────────────────────────────────────────

export async function suspendTenant(
  slug: string,
  reason: string,
  actor: string
): Promise<void> {
  const { rows } = await dbPool.query(
    'SELECT * FROM tenants WHERE slug = $1',
    [slug]
  );
  if (rows.length === 0) throw new Error(`Tenant not found: ${slug}`);
  const tenant = rows[0] as TenantRecord;
  if (!tenant.k8sNamespace) return; // Pool tenant — handled differently

  // Scale down to 0 replicas
  await k8sAppsApi.patchNamespacedDeployment(
    'hrms-app',
    tenant.k8sNamespace,
    [{ op: 'replace', path: '/spec/replicas', value: 0 }],
    undefined, undefined, undefined, undefined, undefined,
    { headers: { 'Content-Type': 'application/json-patch+json' } }
  );

  await updateTenantStatus(tenant.id, {
    provisionStatus: 'SUSPENDED',
    suspendedAt: new Date(),
  });
  await logEvent(tenant.id, 'SUSPENDED', { reason }, undefined, actor);
}

// ─── resumeTenant ─────────────────────────────────────────────────────────────

export async function resumeTenant(
  slug: string,
  actor: string
): Promise<void> {
  const { rows } = await dbPool.query(
    'SELECT * FROM tenants WHERE slug = $1',
    [slug]
  );
  if (rows.length === 0) throw new Error(`Tenant not found: ${slug}`);
  const tenant = rows[0] as TenantRecord;
  if (!tenant.k8sNamespace) return;

  // Restore replicas
  await k8sAppsApi.patchNamespacedDeployment(
    'hrms-app',
    tenant.k8sNamespace,
    [{ op: 'replace', path: '/spec/replicas', value: 2 }],
    undefined, undefined, undefined, undefined, undefined,
    { headers: { 'Content-Type': 'application/json-patch+json' } }
  );

  await updateTenantStatus(tenant.id, { provisionStatus: 'ACTIVE' });
  await logEvent(tenant.id, 'RESUMED', undefined, undefined, actor);
}

// ─── deleteTenant ─────────────────────────────────────────────────────────────

export async function deleteTenant(
  slug: string,
  actor: string
): Promise<void> {
  const { rows } = await dbPool.query(
    'SELECT * FROM tenants WHERE slug = $1',
    [slug]
  );
  if (rows.length === 0) throw new Error(`Tenant not found: ${slug}`);
  const tenant = rows[0] as TenantRecord;

  await updateTenantStatus(tenant.id, { provisionStatus: 'DEPROVISIONING' });
  await logEvent(tenant.id, 'DEPROVISION_STARTED', undefined, undefined, actor);

  // 1. Helm uninstall (removes all K8s resources in namespace)
  if (tenant.helmReleaseName && tenant.k8sNamespace) {
    try {
      execFileSync('helm', [
        'uninstall', tenant.helmReleaseName,
        '--namespace', tenant.k8sNamespace,
        '--wait', '--timeout', '3m',
      ], { stdio: 'pipe' });
    } catch (e) {
      console.warn(`Helm uninstall warning for ${slug}:`, e);
    }
  }

  // 2. Delete namespace (removes PVCs, services, etc.)
  if (tenant.k8sNamespace) {
    try {
      await k8sCoreApi.deleteNamespace(tenant.k8sNamespace);
    } catch (e) {
      console.warn(`Namespace deletion warning for ${slug}:`, e);
    }
  }

  // 3. Delete AWS secrets
  for (const path of [
    `/hrms/tenants/${slug}/db-password`,
    `/hrms/tenants/${slug}/app-secret`,
  ]) {
    try {
      await secretsClient.send(
        new DeleteSecretCommand({
          SecretId: path,
          ForceDeleteWithoutRecovery: false,  // 7-day recovery window
        })
      );
    } catch (e) {
      console.warn(`Secret deletion warning for ${path}:`, e);
    }
  }

  // 4. Mark deleted
  await updateTenantStatus(tenant.id, {
    provisionStatus: 'DELETED',
    deletedAt: new Date(),
  });
  await logEvent(tenant.id, 'DEPROVISION_COMPLETE', undefined, undefined, actor);
}

// ─── getTenantStatus ──────────────────────────────────────────────────────────

export async function getTenantStatus(slug: string): Promise<{
  slug: string;
  provisionStatus: ProvisionStatus;
  appUrl: string | null;
  plan: Plan;
  tier: Tier;
  events: Array<{ eventType: string; occurredAt: Date; error?: string }>;
}> {
  const { rows: tenantRows } = await dbPool.query(
    'SELECT * FROM tenants WHERE slug = $1',
    [slug]
  );
  if (tenantRows.length === 0) throw new Error(`Tenant not found: ${slug}`);
  const tenant = tenantRows[0] as TenantRecord;

  const { rows: eventRows } = await dbPool.query(
    `SELECT event_type, occurred_at, error
     FROM provisioning_events
     WHERE tenant_id = $1
     ORDER BY occurred_at ASC`,
    [tenant.id]
  );

  return {
    slug: tenant.slug,
    provisionStatus: tenant.provisionStatus,
    appUrl: tenant.appUrl,
    plan: tenant.plan,
    tier: tenant.tier,
    events: eventRows.map(r => ({
      eventType: r.event_type,
      occurredAt: r.occurred_at,
      error: r.error ?? undefined,
    })),
  };
}
