/** How a part's vertices vary its colour (cellVertexTone): one random tone per connected piece
 * (mitochondria, dense bodies, neighbour cells), or a slow drift over the µm point for one-piece cells. */
export type CellTone = 'piece' | 'drift';
