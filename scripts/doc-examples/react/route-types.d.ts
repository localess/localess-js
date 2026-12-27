import type { ClientLoaderFunctionArgs, LoaderFunctionArgs } from 'react-router';

/** What React Router generates for a route module: `./+types/<route>`. */
export namespace Route {
  type LoaderArgs = LoaderFunctionArgs;
  type ClientLoaderArgs = ClientLoaderFunctionArgs;
  type ComponentProps = { loaderData: any; params: any };
  type ErrorBoundaryProps = { error: unknown };
}
