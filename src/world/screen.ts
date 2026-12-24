import type { WebGLRenderer } from 'three';

/** The one renderer of the game. Whoever else needs a picture borrows it, so that everything is on the graphics card once. */
export const screen: { gl?: WebGLRenderer } = {};
