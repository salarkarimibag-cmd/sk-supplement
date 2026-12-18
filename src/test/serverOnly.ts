// Stands in for `server-only` under Vitest. Next.js resolves that import
// itself (a build error if a client component reaches the module); outside
// Next the npm package isn't installed, and its real code would throw
// anyway, since tests don't run with the react-server condition.
export {};
