/**
 * A column's head's id: a choice made from the comparison moves the focus there. Shared by the
 * server-rendered table and the client piece that moves the focus, so it lives in neither.
 */
export const columnHeadId = (scenarioId: string) => `comparison-column-${scenarioId}`;
