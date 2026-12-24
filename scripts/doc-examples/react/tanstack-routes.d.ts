/** What TanStack Start generates in `routeTree.gen.ts`, for the routes the docs show. */
type FileRoute<Id extends string, Path extends string> = { id: Id; path: Path; fullPath: Path; preLoaderRoute: any; parentRoute: any };

declare module '@tanstack/react-router' {
  interface FileRoutesByPath {
    '/$': FileRoute<'/$', '/$'>;
    '/_site': FileRoute<'/_site', ''>;
    '/_site/$': FileRoute<'/_site/$', '/$'>;
  }
}

export {};
