// Next.js auto-loads this on the client before the app boots (any React/router code
// isn't available yet, so keep this to global init like MSW's request interception).
if (process.env.NEXT_PUBLIC_API_MOCKING !== "disabled") {
  void (async () => {
    const { worker } = await import("./mocks/browser");
    await worker.start({
      onUnhandledRequest: "bypass",
      serviceWorker: { url: "/mockServiceWorker.js" },
    });
  })();
}

export {};
