/** Downloads the team tree, in a file of its own so that a test can make it fail. */
export const loadTeamCanvas = () => import("./team-canvas").then(({ TeamCanvas }) => TeamCanvas);
