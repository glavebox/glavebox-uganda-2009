import { QueryClient, dehydrate, hydrate } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, rootRouteId, RouterProvider } from "@tanstack/react-router";
import { act, createElement, type ReactNode } from "react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });

  it("hydrates RootComponent and / route without React hydration mismatches", async () => {
    const rootRoute = routeTree as unknown as {
      options: { shellComponent?: ((props: { children: ReactNode }) => ReactNode) | undefined };
    };
    const origShell = rootRoute.options.shellComponent;
    rootRoute.options.shellComponent = ({ children }: { children: ReactNode }) => children;

    try {
      const serverQc = new QueryClient();
      const serverCategories = [
        { id: "cat-1", name: "Electronics", slug: "electronics", icon: "📱", parent_id: null, sort_order: 1 },
      ];
      serverQc.setQueryData(["categories"], serverCategories);

      const serverRouter = createRouter({
        routeTree,
        context: { queryClient: serverQc },
        history: createMemoryHistory({ initialEntries: ["/"] }),
        dehydrate: (() => ({ queryClientState: dehydrate(serverQc) })) as never,
      });
      await serverRouter.load();
      const ssrMarkup = renderToString(createElement(RouterProvider, { router: serverRouter }));

      const container = document.createElement("div");
      container.innerHTML = ssrMarkup;
      document.body.appendChild(container);

      const clientQc = new QueryClient();
      const clientRouter = createRouter({
        routeTree,
        context: { queryClient: clientQc },
        history: createMemoryHistory({ initialEntries: ["/"] }),
        hydrate: (d: Record<string, unknown>) => {
          const state = d?.["queryClientState"];
          if (state) hydrate(clientQc, state as Parameters<typeof hydrate>[1]);
        },
      });
      const dehydratedData = (await serverRouter.options.dehydrate?.()) as Record<string, unknown>;
      await clientRouter.options.hydrate?.(dehydratedData as never);
      await clientRouter.load();

      const recoverableErrors: unknown[] = [];
      let root: Root | null = null;
      const g = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean | undefined };
      const prevAct = g.IS_REACT_ACT_ENVIRONMENT;
      g.IS_REACT_ACT_ENVIRONMENT = true;
      try {
        await act(async () => {
          root = hydrateRoot(container, createElement(RouterProvider, { router: clientRouter }), {
            onRecoverableError: (err) => {
              recoverableErrors.push(err);
            },
          });
        });
      } finally {
        if (prevAct === undefined) delete g.IS_REACT_ACT_ENVIRONMENT;
        else g.IS_REACT_ACT_ENVIRONMENT = prevAct;
      }

      expect(recoverableErrors).toEqual([]);
      (root as Root | null)?.unmount();
      container.remove();
    } finally {
      if (origShell === undefined) delete rootRoute.options.shellComponent;
      else rootRoute.options.shellComponent = origShell;
    }
  });
});
