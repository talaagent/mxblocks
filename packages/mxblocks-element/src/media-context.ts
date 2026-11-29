import { React } from "./react";
/** Consumer-owned authenticated mxc transport. Never receives an external URL. */
export type MediaResolver = (mxc: string, signal: AbortSignal) => Promise<Blob>;
export const MediaContext = React.createContext<MediaResolver | null>(null);
