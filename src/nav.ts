export type Route =
  | { name: 'athletes' }
  | { name: 'athlete'; athleteId: number }
  | { name: 'sessionForm'; athleteId: number; sessionId?: number }
  | { name: 'fitImport'; athleteId: number };

export type Nav = {
  push: (r: Route) => void;
  pop: () => void;
};
