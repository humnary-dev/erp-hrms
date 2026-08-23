# INFRA-01 · SaaS Multi-Tenant Architecture
**Product:** Factory HRMS — SaaS Edition  
**Version:** 1.0  
**Scope:** Customer Registration → Tenant Provisioning → Kubernetes Isolation → Lifecycle Management  
**Companion files:** `helm/hrms-tenant/` · `control-plane/src/provisioning.service.ts`

---

## 1. ARCHITECTURE OVERVIEW

### 1.1 Tenancy Model — Two Isolation Tiers × Two Hosting Modes

A tenant is a **company**, which may operate multiple factories (`plants`) — see
`db-blueprint/01-core-shared.md`. All of a tenant's plants live in that one tenant's database;
plants are never split across databases. That single tenant database, in turn, is placed by two
independent choices: **isolation tier** (how it shares infrastructure with other tenants) and
**hosting mode** (who operates the infrastructure it runs on).

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        FACTORY HRMS SAAS PLATFORM                       │
├─────────────────────────────────┬───────────────────────────────────────┤
│       POOL TIER (Shared)        │       SILO TIER (Dedicated)           │
│                                 │                                        │
│  • Trial plan only              │  • Starter / Professional / Enterprise │
│  • <100 employees               │  • 100–2,000 employees                 │
│  • Shared K8s Deployment        │  • Dedicated K8s Namespace (or         │
│  • Shared DB + Row-Level Sec.   │    customer-managed, see §1.2)         │
│  • Shared subdomain pool        │  • Dedicated PostgreSQL Database       │
│  • No SLA guarantee             │  • Custom subdomain: {slug}.hrms.com  │
│                                 │  • 99.9% SLA, data residency option   │
│  Auto-migrates to Silo at:      │                                        │
│  • Any plan upgrade off Trial   │  Onboards in ~90 seconds via          │
│  • 100 employee threshold       │  automated provisioning pipeline       │
└─────────────────────────────────┴───────────────────────────────────────┘
```

Silo tier's dedicated database is always single-tenant — but "dedicated" no longer implies "we
host it." §1.2 below splits that into two hosting modes.

### 1.2 Hosting Mode — Platform-Managed vs. Self-Hosted

Only Silo-tier tenants (Starter and above) may choose self-hosting — Pool tier's shared DB only
makes sense operated by us, since it's physically holding other tenants' rows too.

| | **Platform-Managed** (default) | **Self-Hosted** |
|---|---|---|
| Database | Provisioned and operated by us (CloudNativePG in our EKS cluster) | Customer's own PostgreSQL, on their own servers/hosting |
| App runtime | Our K8s namespace, our Helm release | Customer runs the same Docker image / Helm chart on their own infra — same artifact, different operator |
| Upgrades | Automatic, rolling, platform-driven (§6.1) | Customer pulls and applies new image tags on their own schedule |
| Data residency | Wherever our cluster region is | Fully on customer's infrastructure — HR/payroll data never touches our servers |
| Subscription enforcement | Implicit — we control the infra, suspend by scaling to 0 | **License phone-home** (§2.4) — the only thing that crosses the boundary between us and a self-hosted instance is `tenant_id` + license metadata, never HR/payroll data |

`tenants.hosting_mode` (`PLATFORM_MANAGED` / `SELF_HOSTED`, Control Plane DB, §2.1) records which
applies. Switching an existing tenant from platform-managed to self-hosted (or back) is an
operational migration (pg_dump/restore, same mechanics as §3.2's pool→silo migration), not
something the tenant self-serves today.

### 1.2 Platform Topology

```
                         ┌─────────────────────────┐
                         │    PUBLIC INTERNET       │
                         └────────────┬────────────┘
                                      │
                    ┌─────────────────┼─────────────────┐
                    │                 │                  │
           ┌────────▼───────┐ ┌──────▼──────┐ ┌────────▼────────┐
           │ yourhrms.com   │ │  *.hrms.com │ │  api.hrms.com   │
           │ (marketing /   │ │  (tenant    │ │  (Control Plane │
           │  registration) │ │   apps)     │ │   API)          │
           └────────┬───────┘ └──────┬──────┘ └────────┬────────┘
                    │                │                  │
                    └────────────────┼──────────────────┘
                                     │
                          ┌──────────▼──────────┐
                          │   NGINX INGRESS      │
                          │   CONTROLLER         │
                          │   (wildcard TLS      │
                          │   *.hrms.com)        │
                          └──────────┬───────────┘
                                     │
          ┌──────────────────────────┼──────────────────────────┐
          │                          │                           │
┌─────────▼──────────┐   ┌──────────▼──────────┐  ┌────────────▼──────────┐
│  NS: control-plane │   │  NS: tenant-pool     │  │  NS: tenant-{slug}    │
│                    │   │                      │  │  (one per silo tenant)│
│  control-plane-api │   │  hrms-app (shared)   │  │  hrms-app             │
│  provisioning-svc  │   │  postgres (shared +  │  │  postgres (dedicated) │
│  billing-svc       │   │    RLS)              │  │  redis (dedicated)    │
│  notification-svc  │   │  redis (shared)      │  │  worker               │
│  tenant-registry   │   │                      │  │                       │
└─────────┬──────────┘   └──────────────────────┘  └───────────────────────┘
          │
          │  provisions / manages
          ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    SHARED PLATFORM SERVICES                              │
│  cert-manager  │  ExternalDNS  │  CloudNativePG  │  External Secrets   │
│  ArgoCD        │  Prometheus   │  Grafana        │  Loki (logs)        │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 2. CONTROL PLANE API DESIGN

The Control Plane is a **completely separate service** from the HRMS application. It knows about tenants, plans, and provisioning — but it knows nothing about payroll or HR data. The two never share a database.

### 2.1 Control Plane Database Schema

```sql
-- Tenants registry (Control Plane DB — NOT the HRMS application DB)
CREATE TABLE tenants (
  id                UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  slug              VARCHAR(40)   NOT NULL UNIQUE,    -- "pt-steel", "abc-auto"
  company_name      VARCHAR(120)  NOT NULL,
  plan              VARCHAR(20)   NOT NULL DEFAULT 'TRIAL'
                    CHECK (plan IN ('TRIAL','STARTER','PROFESSIONAL','ENTERPRISE')),
  tier              VARCHAR(10)   NOT NULL DEFAULT 'POOL'
                    CHECK (tier IN ('POOL','SILO')),
  hosting_mode      VARCHAR(20)   NOT NULL DEFAULT 'PLATFORM_MANAGED'
                    CHECK (hosting_mode IN ('PLATFORM_MANAGED','SELF_HOSTED')),
                    -- SELF_HOSTED only valid when tier = 'SILO' (enforced at the API layer,
                    -- not a DB constraint — see §1.2); Pool tier's shared DB can't be self-hosted.

  -- Registration
  admin_email       VARCHAR(120)  NOT NULL UNIQUE,
  admin_name        VARCHAR(80)   NOT NULL,
  country_code      CHAR(2)       NOT NULL DEFAULT 'IN',
  industry          VARCHAR(40)   DEFAULT 'MANUFACTURING',
  employee_count    INTEGER,

  -- Provisioning state
  provision_status  VARCHAR(20)   NOT NULL DEFAULT 'PENDING'
                    CHECK (provision_status IN
                      ('PENDING','PROVISIONING','ACTIVE','SUSPENDED','DEPROVISIONING','DELETED')),
  provision_started_at  TIMESTAMPTZ,
  provision_completed_at TIMESTAMPTZ,
  provision_error   TEXT,

  -- Infrastructure references
  k8s_namespace     VARCHAR(63),    -- "tenant-pt-steel"
  db_name           VARCHAR(63),    -- "hrms_pt_steel"
  db_host           TEXT,
  app_url           TEXT,           -- "https://pt-steel.hrms.com"
  helm_release_name VARCHAR(53),    -- "hrms-pt-steel"
  helm_chart_version VARCHAR(20),

  -- Billing
  stripe_customer_id VARCHAR(40),
  stripe_subscription_id VARCHAR(40),
  trial_ends_at     TIMESTAMPTZ,
  billing_cycle_anchor DATE,

  -- Lifecycle
  created_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),
  activated_at      TIMESTAMPTZ,
  suspended_at      TIMESTAMPTZ,
  deleted_at        TIMESTAMPTZ
);

CREATE INDEX idx_tenants_slug   ON tenants(slug);
CREATE INDEX idx_tenants_status ON tenants(provision_status);
CREATE INDEX idx_tenants_plan   ON tenants(plan, tier);

-- License check-in log for SELF_HOSTED tenants (§2.4) — one row per phone-home call.
-- Nothing here is HR/payroll data: only the fact that a licensed instance is alive and its plan
-- is what it claims to be.
CREATE TABLE license_checkins (
  id                UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         UUID          NOT NULL REFERENCES tenants(id),
  instance_fingerprint VARCHAR(64), -- stable hash the self-hosted app derives locally (not a real device ID)
  app_version       VARCHAR(20),
  reported_employee_count INTEGER, -- for plan-limit enforcement, not individual employee data
  result            VARCHAR(20)   NOT NULL, -- VALID / PLAN_LIMIT_EXCEEDED / SUSPENDED / UNKNOWN_TENANT
  checked_in_at     TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX idx_license_checkins_tenant ON license_checkins(tenant_id, checked_in_at DESC);

-- Provisioning audit log
CREATE TABLE provisioning_events (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     UUID        NOT NULL REFERENCES tenants(id),
  event_type    VARCHAR(40) NOT NULL,
  -- PROVISION_STARTED / NS_CREATED / DB_CREATED / HELM_INSTALLED /
  -- DNS_CONFIGURED / TLS_READY / PROVISION_COMPLETE / PROVISION_FAILED /
  -- PLAN_UPGRADED / MIGRATED_TO_SILO / SUSPENDED / DELETED
  payload       JSONB,
  error         TEXT,
  actor         VARCHAR(80),  -- "system" or admin email
  occurred_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### 2.2 Control Plane API Endpoints

**Base URL:** `https://api.hrms.com/v1`

#### Customer Registration & Provisioning

| Method | Path | Description | Auth |
|---|---|---|---|
| `POST` | `/register` | Register new customer, trigger provisioning | Public |
| `GET` | `/tenants/:slug/status` | Poll provisioning status | API Key |
| `POST` | `/tenants/:slug/activate` | Manually activate after email verification | Internal |
| `POST` | `/tenants/:slug/suspend` | Suspend (non-payment, abuse) | Admin |
| `POST` | `/tenants/:slug/resume` | Resume suspended tenant | Admin |
| `DELETE` | `/tenants/:slug` | Begin deprovisioning / offboarding | Admin |
| `GET` | `/tenants` | List all tenants with status | Admin |
| `GET` | `/tenants/:slug` | Tenant detail + infra refs | Admin |

#### Plan & Migration

| Method | Path | Description | Auth |
|---|---|---|---|
| `POST` | `/tenants/:slug/upgrade` | Upgrade plan, trigger silo migration if needed | Admin / Webhook |
| `POST` | `/tenants/:slug/migrate-to-silo` | Force migrate pool → silo | Admin |
| `GET` | `/tenants/:slug/migration-status` | Poll migration progress | API Key |

#### Health & Operations

| Method | Path | Description | Auth |
|---|---|---|---|
| `GET` | `/health` | Control plane health | Public |
| `GET` | `/tenants/:slug/health` | Tenant app + DB health | Admin |
| `POST` | `/tenants/:slug/restart` | Rolling restart tenant pods | Admin |
| `POST` | `/webhooks/stripe` | Stripe billing webhooks | Stripe sig |

### 2.3 Registration Request / Response

```json
POST /register
{
  "company_name": "PT Steel Industries",
  "admin_email": "hr@ptsteel.co.id",
  "admin_name": "Budi Santoso",
  "country_code": "ID",
  "employee_count": 850,
  "plan": "PROFESSIONAL",
  "preferred_slug": "pt-steel"
}

Response 202 Accepted:
{
  "tenant_id": "uuid",
  "slug": "pt-steel",
  "app_url": "https://pt-steel.hrms.com",
  "provision_status": "PROVISIONING",
  "status_poll_url": "https://api.hrms.com/v1/tenants/pt-steel/status",
  "estimated_ready_in_seconds": 90,
  "message": "Your HRMS is being provisioned. You will receive an email when it is ready."
}
```

### 2.4 License Phone-Home (Self-Hosted Only)

A self-hosted instance never lets HR/payroll data leave the customer's infrastructure — the
license check-in is the *only* network call it makes to us, and its payload is limited to
`tenant_id` + non-identifying counts (§2.1 `license_checkins`). Platform-managed tenants (Pool or
Silo) don't need this at all — we already control their infra directly.

```
POST https://api.hrms.com/v1/license/checkin
{
  "tenant_id": "uuid",
  "instance_fingerprint": "sha256-of-something-locally-stable",
  "app_version": "2.1.4",
  "reported_employee_count": 340
}

Response 200:
{
  "result": "VALID",
  "plan": "PROFESSIONAL",
  "plan_employee_limit": 2000,
  "next_checkin_due_by": "2026-08-16T14:00:00Z",
  "grace_period_hours": 168
}
```

**Cadence:** every 24h, triggered by a background job in the self-hosted app itself (same
`internal/outboxrelay`-style periodic-worker shape already used for the outbox relay —
`internal/license`, not built yet, see the backend task list).

**Offline tolerance:** `grace_period_hours` (default 168h / 7 days) is how long the self-hosted
app keeps functioning normally after its last successful check-in if it can't reach us — network
blips or a customer's firewalled environment shouldn't lock HR out of payroll. Past the grace
window, the app moves to a **read-only degraded mode** (no new writes, existing data still
readable/exportable) rather than a hard lockout — losing access to your own payroll data because
our license server was unreachable is a worse failure mode than a temporarily-annoying read-only
banner. A `SUSPENDED` result (customer stopped paying, confirmed reachable) degrades the same way,
immediately rather than after a grace window.

**`UNKNOWN_TENANT`** — the check-in's `tenant_id` doesn't exist in the Control Plane at all (e.g.
a self-hosted deployment stood up without ever completing registration). Treated the same as
`SUSPENDED` for degrade purposes, logged for follow-up rather than silently ignored.

---

## 3. TENANT PROVISIONING FLOW

### 3.1 Step-by-Step Pipeline

Each step is executed sequentially. If any step fails, the pipeline halts, logs the error to `provisioning_events`, and retries up to 3 times with exponential backoff before alerting the ops team.

```
STEP 1: Validate & Reserve Slug
  ├── Check slug uniqueness in tenants registry
  ├── Sanitize: lowercase, alphanumeric + hyphens only, max 40 chars
  ├── Reserve slug (status = PROVISIONING)
  └── Emit: PROVISION_STARTED event

STEP 2: Create Kubernetes Namespace
  ├── kubectl create namespace tenant-{slug}
  ├── Apply namespace labels:
  │     app.kubernetes.io/managed-by: hrms-control-plane
  │     hrms.io/tenant-slug: {slug}
  │     hrms.io/tier: silo
  ├── Apply ResourceQuota (CPU, memory, pod limits)
  ├── Apply NetworkPolicy (deny all ingress except ingress-controller)
  └── Emit: NS_CREATED event

STEP 3: Create Secrets
  ├── Generate DB password (32-char random)
  ├── Generate APP_SECRET (64-char random)
  ├── Store in AWS Secrets Manager: /hrms/tenants/{slug}/db-password
  ├── Store in AWS Secrets Manager: /hrms/tenants/{slug}/app-secret
  ├── Create ExternalSecret resource in namespace (syncs to K8s Secret)
  └── Emit: SECRETS_CREATED event

STEP 4: Provision PostgreSQL Database
  ├── Create CloudNativePG Cluster resource in namespace
  │     (or CREATE DATABASE hrms_{slug} on shared RDS for pool tier)
  ├── Wait for cluster to be Ready (poll every 5s, timeout 120s)
  ├── Run DB migrations (Kubernetes Job: hrms-migrate-{slug})
  ├── Seed initial data (admin user, default roles, org structure templates)
  └── Emit: DB_CREATED event

STEP 5: Deploy HRMS Application via Helm
  ├── helm install hrms-{slug} ./hrms-tenant \
  │     --namespace tenant-{slug} \
  │     --set tenant.slug={slug} \
  │     --set tenant.appUrl=https://{slug}.hrms.com \
  │     --set image.tag={CURRENT_STABLE_VERSION} \
  │     --set resources.tier=professional \
  │     -f ./values-professional.yaml
  ├── Wait for Deployment rollout (kubectl rollout status)
  └── Emit: HELM_INSTALLED event

STEP 6: Configure DNS
  ├── ExternalDNS automatically picks up Ingress annotation
  │     external-dns.alpha.kubernetes.io/hostname: {slug}.hrms.com
  ├── Creates A record → Ingress controller Load Balancer IP
  ├── DNS propagation wait (poll, timeout 60s)
  └── Emit: DNS_CONFIGURED event

STEP 7: Issue TLS Certificate
  ├── cert-manager processes Certificate resource (created by Helm)
  ├── ACME challenge via Let's Encrypt (DNS-01 or HTTP-01)
  ├── Certificate issued and stored as K8s Secret
  ├── Ingress starts serving HTTPS
  └── Emit: TLS_READY event

STEP 8: Health Check & Activation
  ├── GET https://{slug}.hrms.com/health → expect 200
  ├── GET https://{slug}.hrms.com/api/v1/status → expect {"status":"ok"}
  ├── Update tenants registry: provision_status = ACTIVE, activated_at = now()
  ├── Send welcome email to admin_email with:
  │     URL, first-login credentials, getting-started guide
  └── Emit: PROVISION_COMPLETE event

Total time: 60–120 seconds
```

### 3.2 Pool → Silo Migration Flow

Triggered when a tenant upgrades their plan or crosses 100 employees.

```
MIGRATION STEP 1: Snapshot pool data
  └── pg_dump --schema=tenant_{id} from shared DB → S3 bucket

MIGRATION STEP 2: Provision dedicated silo (Steps 2–5 above)
  └── Empty DB created, migrations run

MIGRATION STEP 3: Restore data into silo DB
  └── pg_restore into new dedicated DB

MIGRATION STEP 4: Verify data integrity
  └── Row count comparison, checksum validation

MIGRATION STEP 5: DNS cutover
  └── Update Ingress to point to silo namespace
  └── DNS TTL was pre-lowered to 60s at migration start

MIGRATION STEP 6: Decommission pool slot
  └── Remove tenant schema from shared DB (after 48h retention window)

Total downtime: ~30 seconds (DNS cutover only)
```

---

## 4. KUBERNETES MANIFESTS

> All manifests below are also templated in the Helm chart (`helm/hrms-tenant/templates/`).
> The Helm versions use `{{ .Values.* }}` variables — these are the rendered equivalents
> for documentation clarity.

### 4.1 Namespace + Labels

```yaml
# templates/namespace.yaml
apiVersion: v1
kind: Namespace
metadata:
  name: tenant-pt-steel
  labels:
    app.kubernetes.io/managed-by: hrms-control-plane
    app.kubernetes.io/part-of: hrms-saas
    hrms.io/tenant-slug: pt-steel
    hrms.io/tier: silo
    hrms.io/plan: professional
  annotations:
    hrms.io/provisioned-at: "2026-07-23T10:00:00Z"
    hrms.io/tenant-id: "uuid-here"
```

### 4.2 Resource Quota (per tier)

```yaml
# templates/resourcequota.yaml
apiVersion: v1
kind: ResourceQuota
metadata:
  name: tenant-quota
  namespace: tenant-pt-steel
spec:
  hard:
    # Professional tier limits
    requests.cpu: "2"
    requests.memory: 4Gi
    limits.cpu: "4"
    limits.memory: 8Gi
    pods: "20"
    persistentvolumeclaims: "5"
    services: "10"
    secrets: "30"
    configmaps: "20"
---
# Trial tier (pool) — much smaller
# requests.cpu: "200m"
# requests.memory: 256Mi
# limits.cpu: "500m"
# limits.memory: 512Mi
```

### 4.3 Network Policy — Default Deny + Allow Rules

```yaml
# templates/networkpolicy.yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny-all
  namespace: tenant-pt-steel
spec:
  podSelector: {}
  policyTypes:
    - Ingress
    - Egress
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-ingress-controller
  namespace: tenant-pt-steel
spec:
  podSelector:
    matchLabels:
      app: hrms-app
  policyTypes:
    - Ingress
  ingress:
    - from:
        - namespaceSelector:
            matchLabels:
              kubernetes.io/metadata.name: ingress-nginx
      ports:
        - protocol: TCP
          port: 3000
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-app-to-db
  namespace: tenant-pt-steel
spec:
  podSelector:
    matchLabels:
      app: hrms-postgres
  policyTypes:
    - Ingress
  ingress:
    - from:
        - podSelector:
            matchLabels:
              app: hrms-app
      ports:
        - protocol: TCP
          port: 5432
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-egress-external
  namespace: tenant-pt-steel
spec:
  podSelector:
    matchLabels:
      app: hrms-app
  policyTypes:
    - Egress
  egress:
    # Allow DNS
    - ports:
        - protocol: UDP
          port: 53
    # Allow HTTPS to external services (email, WhatsApp API, bank APIs)
    - ports:
        - protocol: TCP
          port: 443
    # Allow PostgreSQL within namespace
    - to:
        - podSelector:
            matchLabels:
              app: hrms-postgres
      ports:
        - protocol: TCP
          port: 5432
```

### 4.4 ExternalSecret (syncs from AWS Secrets Manager)

```yaml
# templates/externalsecret.yaml
apiVersion: external-secrets.io/v1beta1
kind: ExternalSecret
metadata:
  name: hrms-tenant-secrets
  namespace: tenant-pt-steel
spec:
  refreshInterval: 1h
  secretStoreRef:
    name: aws-secretsmanager
    kind: ClusterSecretStore
  target:
    name: hrms-secrets
    creationPolicy: Owner
  data:
    - secretKey: DB_PASSWORD
      remoteRef:
        key: /hrms/tenants/pt-steel/db-password
    - secretKey: APP_SECRET
      remoteRef:
        key: /hrms/tenants/pt-steel/app-secret
    - secretKey: SMTP_PASSWORD
      remoteRef:
        key: /hrms/shared/smtp-password
    - secretKey: WHATSAPP_API_KEY
      remoteRef:
        key: /hrms/shared/whatsapp-api-key
```

### 4.5 ConfigMap — Tenant Configuration

```yaml
# templates/configmap.yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: hrms-tenant-config
  namespace: tenant-pt-steel
data:
  TENANT_SLUG: "pt-steel"
  TENANT_ID: "uuid-here"
  APP_URL: "https://pt-steel.hrms.com"
  DB_HOST: "hrms-postgres-rw.tenant-pt-steel.svc.cluster.local"
  DB_PORT: "5432"
  DB_NAME: "hrms_pt_steel"
  DB_USER: "hrms_pt_steel_app"
  REDIS_URL: "redis://hrms-redis.tenant-pt-steel.svc.cluster.local:6379"
  NODE_ENV: "production"
  LOG_LEVEL: "info"
  MAX_EMPLOYEES: "2000"
  PLAN: "PROFESSIONAL"
  TIER: "SILO"
  TIMEZONE: "Asia/Kolkata"
```

### 4.6 Deployment — HRMS Application

```yaml
# templates/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: hrms-app
  namespace: tenant-pt-steel
  labels:
    app: hrms-app
    app.kubernetes.io/name: hrms-app
    app.kubernetes.io/version: "2.1.4"
    hrms.io/tenant-slug: pt-steel
spec:
  replicas: 2
  selector:
    matchLabels:
      app: hrms-app
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0          # Zero downtime deployments
  template:
    metadata:
      labels:
        app: hrms-app
        hrms.io/tenant-slug: pt-steel
      annotations:
        prometheus.io/scrape: "true"
        prometheus.io/port: "9090"
        prometheus.io/path: "/metrics"
    spec:
      serviceAccountName: hrms-app-sa
      securityContext:
        runAsNonRoot: true
        runAsUser: 1001
        fsGroup: 1001
      terminationGracePeriodSeconds: 60

      initContainers:
        # Wait for DB to be ready before starting app
        - name: wait-for-db
          image: postgres:16-alpine
          command:
            - sh
            - -c
            - |
              until pg_isready -h $DB_HOST -p $DB_PORT -U $DB_USER; do
                echo "Waiting for database..."
                sleep 2
              done
          envFrom:
            - configMapRef:
                name: hrms-tenant-config
            - secretRef:
                name: hrms-secrets

      containers:
        - name: hrms-api
          image: ghcr.io/yourorg/hrms-api:2.1.4
          ports:
            - name: http
              containerPort: 3000
            - name: metrics
              containerPort: 9090
          envFrom:
            - configMapRef:
                name: hrms-tenant-config
            - secretRef:
                name: hrms-secrets
          resources:
            requests:
              cpu: 250m
              memory: 512Mi
            limits:
              cpu: 1000m
              memory: 1Gi
          readinessProbe:
            httpGet:
              path: /health/ready
              port: 3000
            initialDelaySeconds: 10
            periodSeconds: 5
            failureThreshold: 3
          livenessProbe:
            httpGet:
              path: /health/live
              port: 3000
            initialDelaySeconds: 30
            periodSeconds: 15
            failureThreshold: 3
          lifecycle:
            preStop:
              exec:
                command: ["/bin/sh", "-c", "sleep 5"]  # Let LB drain connections
          volumeMounts:
            - name: tmp
              mountPath: /tmp

        # Background job worker (payroll calc, notifications, report generation)
        - name: hrms-worker
          image: ghcr.io/yourorg/hrms-worker:2.1.4
          command: ["node", "dist/worker.js"]
          envFrom:
            - configMapRef:
                name: hrms-tenant-config
            - secretRef:
                name: hrms-secrets
          resources:
            requests:
              cpu: 100m
              memory: 256Mi
            limits:
              cpu: 500m
              memory: 512Mi

      volumes:
        - name: tmp
          emptyDir: {}
```

### 4.7 Horizontal Pod Autoscaler

```yaml
# templates/hpa.yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: hrms-app-hpa
  namespace: tenant-pt-steel
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: hrms-app
  minReplicas: 2        # Always ≥2 for HA
  maxReplicas: 8        # Professional tier cap
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 65
    - type: Resource
      resource:
        name: memory
        target:
          type: Utilization
          averageUtilization: 75
  behavior:
    scaleDown:
      stabilizationWindowSeconds: 300   # Wait 5min before scaling down
      policies:
        - type: Pods
          value: 1
          periodSeconds: 60
    scaleUp:
      stabilizationWindowSeconds: 30
      policies:
        - type: Pods
          value: 2
          periodSeconds: 30
```

### 4.8 Service

```yaml
# templates/service.yaml
apiVersion: v1
kind: Service
metadata:
  name: hrms-app
  namespace: tenant-pt-steel
  labels:
    app: hrms-app
spec:
  type: ClusterIP
  selector:
    app: hrms-app
  ports:
    - name: http
      port: 80
      targetPort: 3000
    - name: metrics
      port: 9090
      targetPort: 9090
```

### 4.9 Ingress with TLS

```yaml
# templates/ingress.yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: hrms-app
  namespace: tenant-pt-steel
  annotations:
    kubernetes.io/ingress.class: nginx
    cert-manager.io/cluster-issuer: letsencrypt-prod
    external-dns.alpha.kubernetes.io/hostname: pt-steel.hrms.com
    nginx.ingress.kubernetes.io/proxy-body-size: "50m"       # For file uploads
    nginx.ingress.kubernetes.io/proxy-read-timeout: "120"    # For long payroll runs
    nginx.ingress.kubernetes.io/rate-limit: "100"            # Req/min per IP
    nginx.ingress.kubernetes.io/ssl-redirect: "true"
spec:
  tls:
    - hosts:
        - pt-steel.hrms.com
      secretName: hrms-tls-pt-steel
  rules:
    - host: pt-steel.hrms.com
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: hrms-app
                port:
                  number: 80
---
# TLS Certificate resource (cert-manager)
apiVersion: cert-manager.io/v1
kind: Certificate
metadata:
  name: hrms-tls-pt-steel
  namespace: tenant-pt-steel
spec:
  secretName: hrms-tls-pt-steel
  issuerRef:
    name: letsencrypt-prod
    kind: ClusterIssuer
  dnsNames:
    - pt-steel.hrms.com
```

### 4.10 CloudNativePG Cluster (PostgreSQL)

```yaml
# templates/postgres.yaml
apiVersion: postgresql.cnpg.io/v1
kind: Cluster
metadata:
  name: hrms-postgres
  namespace: tenant-pt-steel
spec:
  instances: 2              # Primary + 1 replica (HA)
  imageName: ghcr.io/cloudnative-pg/postgresql:16.3

  bootstrap:
    initdb:
      database: hrms_pt_steel
      owner: hrms_pt_steel_app
      secret:
        name: hrms-secrets   # contains DB_PASSWORD

  storage:
    size: 20Gi
    storageClass: gp3         # AWS EBS gp3

  resources:
    requests:
      cpu: 250m
      memory: 512Mi
    limits:
      cpu: 1000m
      memory: 2Gi

  backup:
    retentionPolicy: "30d"
    barmanObjectStore:
      destinationPath: "s3://hrms-backups/tenants/pt-steel"
      s3Credentials:
        accessKeyId:
          name: hrms-secrets
          key: AWS_ACCESS_KEY_ID
        secretAccessKey:
          name: hrms-secrets
          key: AWS_SECRET_ACCESS_KEY

  monitoring:
    enablePodMonitor: true

  # Automatic failover
  failoverDelay: 0
  switchoverDelay: 40
```

---

## 5. HELM CHART STRUCTURE

```
helm/hrms-tenant/
├── Chart.yaml                    # Chart metadata + version
├── values.yaml                   # Default values (overridden per tier)
├── values-trial.yaml              # Pool tier overrides (shared deployment, not per-tenant)
├── values-starter.yaml           # Silo tier overrides — smallest dedicated-DB footprint
├── values-professional.yaml      # Silo tier overrides
├── values-enterprise.yaml        # Silo tier overrides
├── values-self-hosted.yaml       # Customer-operated equivalent of the Silo profile — no
│                                 #   platform-side ExternalSecret/ArgoCD wiring, license
│                                 #   check-in (§2.4) enabled instead

└── templates/
    ├── _helpers.tpl              # Named template helpers
    ├── namespace.yaml
    ├── resourcequota.yaml
    ├── networkpolicy.yaml
    ├── serviceaccount.yaml
    ├── externalsecret.yaml
    ├── configmap.yaml
    ├── deployment.yaml
    ├── service.yaml
    ├── ingress.yaml
    ├── certificate.yaml
    ├── hpa.yaml
    ├── postgres.yaml             # CloudNativePG Cluster
    ├── redis.yaml                # Redis Deployment (or Bitnami subchart)
    ├── migrate-job.yaml          # One-off DB migration Job
    └── podmonitor.yaml           # Prometheus PodMonitor
```

---

## 6. TENANT LIFECYCLE MANAGEMENT

### 6.1 Version Upgrades (Rolling All Tenants)

When a new HRMS version ships, upgrade all silo tenants without downtime:

```bash
# ArgoCD ApplicationSet upgrades all tenants matching label selector
# Each tenant gets a rolling update: maxUnavailable=0, maxSurge=1
# DB migrations run as init container before new pods start

# Upgrade script (runs in CI/CD):
for tenant in $(kubectl get ns -l hrms.io/tier=silo -o jsonpath='{.items[*].metadata.name}'); do
  helm upgrade ${tenant#tenant-} ./hrms-tenant \
    --namespace $tenant \
    --set image.tag=$NEW_VERSION \
    --reuse-values \
    --wait \
    --timeout 5m
  echo "Upgraded $tenant"
done
```

### 6.2 Tenant Suspension (Non-Payment)

```
1. Scale Deployment replicas → 0 (pods stop, data preserved)
2. Update Ingress → redirect all traffic to /suspended page
3. Update tenants registry: provision_status = SUSPENDED, suspended_at = now()
4. Send suspension email to admin
5. DB remains intact for 30-day grace period
```

### 6.3 Tenant Offboarding / Deletion

```
1. Admin confirms deletion (2FA required)
2. Export full data package → S3 (CSV + DB dump) → email download link to admin
3. 7-day hold before irreversible deletion (regulatory)
4. After hold:
   ├── helm uninstall hrms-{slug} --namespace tenant-{slug}
   ├── kubectl delete namespace tenant-{slug}    (deletes all K8s resources)
   ├── Delete CloudNativePG cluster → PVCs auto-deleted
   ├── Delete AWS Secrets Manager secrets
   ├── Delete DNS record via ExternalDNS annotation removal
   ├── Revoke TLS certificate
   └── Mark tenants registry: provision_status = DELETED, deleted_at = now()
5. S3 data export retained for 7 years per statutory requirement
6. Slug becomes available for reuse after 1 year
```

---

## 7. MONITORING PER TENANT

### 7.1 Prometheus PodMonitor

```yaml
# templates/podmonitor.yaml
apiVersion: monitoring.coreos.com/v1
kind: PodMonitor
metadata:
  name: hrms-app-monitor
  namespace: tenant-pt-steel
  labels:
    hrms.io/tenant-slug: pt-steel
spec:
  selector:
    matchLabels:
      app: hrms-app
  podMetricsEndpoints:
    - port: metrics
      path: /metrics
      interval: 30s
```

### 7.2 Key Metrics to Track per Tenant

| Metric | Alert Threshold | Action |
|---|---|---|
| `hrms_api_response_p99` | >2000ms for 5min | Page on-call |
| `hrms_payroll_run_duration` | >10min | Investigate |
| `hrms_db_connections_active` | >80% of pool | Scale or tune |
| `hrms_punch_queue_lag` | >500 punches behind | T&A service issue |
| `hrms_failed_logins` | >20/min | Possible brute force |
| `container_memory_usage` | >85% of limit | Risk of OOM kill |
| `postgres_replication_lag` | >30s | DB failover risk |
| `cert_expiry_days` | <30 days | Auto-renew cert |

### 7.3 Grafana Dashboard Labels

All dashboards filter by `tenant_slug` label so ops can view any single tenant or all tenants together:

```
{tenant_slug="pt-steel"} — single tenant view
{tenant_slug=~".+"} — all tenants aggregate view
```

---

## 8. COST ESTIMATION PER TENANT (AWS EKS)

| Resource | Silo Professional | Pool Shared (per tenant share) |
|---|---|---|
| Compute (2 pods × 250m CPU) | ~$18/month | ~$2/month |
| Memory (2 pods × 512Mi) | ~$8/month | ~$1/month |
| PostgreSQL storage (20Gi gp3) | ~$2/month | ~$0.20/month |
| DB compute (250m CPU) | ~$12/month | ~$1.50/month |
| Load Balancer share | ~$5/month | ~$0.50/month |
| S3 backups + data | ~$3/month | ~$0.30/month |
| **Total infra cost per tenant** | **~$48/month** | **~$5.50/month** |

At $49/month infra cost per silo tenant, a Professional plan priced at $299/month/tenant gives ~83% gross margin before support and R&D costs.

---

## 9. SHARED PLATFORM SERVICES INSTALLATION ORDER

Install in this exact order on a fresh EKS/GKE/AKS cluster:

```bash
# 1. Cert-manager (TLS automation)
helm install cert-manager jetstack/cert-manager \
  --namespace cert-manager --create-namespace \
  --set installCRDs=true

# 2. NGINX Ingress Controller
helm install ingress-nginx ingress-nginx/ingress-nginx \
  --namespace ingress-nginx --create-namespace

# 3. External Secrets Operator
helm install external-secrets external-secrets/external-secrets \
  --namespace external-secrets --create-namespace

# 4. ExternalDNS (for automatic DNS record management)
helm install external-dns bitnami/external-dns \
  --namespace external-dns --create-namespace \
  --set provider=aws \
  --set aws.zoneType=public

# 5. CloudNativePG Operator
helm install cnpg cloudnative-pg/cloudnative-pg \
  --namespace cnpg-system --create-namespace

# 6. Prometheus + Grafana (kube-prometheus-stack)
helm install monitoring prometheus-community/kube-prometheus-stack \
  --namespace monitoring --create-namespace

# 7. ArgoCD (GitOps for tenant deployments)
helm install argocd argo/argo-cd \
  --namespace argocd --create-namespace

# 8. Deploy Control Plane
helm install hrms-control-plane ./control-plane \
  --namespace control-plane --create-namespace
```

---

## 10. SECURITY HARDENING CHECKLIST

- [ ] All inter-namespace traffic blocked by default NetworkPolicy
- [ ] Each tenant namespace has its own ServiceAccount (no cross-namespace SA sharing)
- [ ] Pod Security Admission: `enforce: restricted` on all tenant namespaces
- [ ] Container images: non-root user, read-only root filesystem, no privilege escalation
- [ ] Secrets never in environment variables directly — always via ExternalSecret → K8s Secret
- [ ] DB credentials rotated every 90 days via Secrets Manager rotation lambda
- [ ] Ingress rate limiting: 100 req/min per IP per tenant
- [ ] WAF rules on Load Balancer (AWS WAF): SQLi, XSS, common attack patterns
- [ ] Vulnerability scanning: Trivy scans on every container image in CI pipeline
- [ ] RBAC: Control Plane service account has only the minimum K8s permissions needed
  - `create/delete namespace`
  - `install/upgrade helm releases` (via Helm SDK)
  - `read pod/deployment status`
- [ ] Audit logs: All `kubectl` actions by Control Plane logged to CloudTrail
- [ ] Tenant data never crosses namespace boundaries at the network level
- [ ] Backup encryption: S3 server-side encryption (SSE-KMS) on all backup buckets

---

*INFRA-01 · SaaS Multi-Tenant Architecture · v1.0 · Factory HRMS*  
*Companion: `helm/hrms-tenant/` · `control-plane/src/provisioning.service.ts`*
