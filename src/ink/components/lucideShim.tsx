/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * lucideShim: vite aliases the bare 'lucide-react' specifier here (exact match
 * only). Every icon a bencho block imports is wrapped so its icons swap to
 * real catalog path atoms when the block's node carries iconOverrides, and
 * register themselves for the inspector's Icons list; any other name passes
 * straight through. The shim's own imports use the package's real entry path,
 * which the exact-match alias does not touch.
 */
// @ts-ignore - resolved by the bundler to the real lucide-react entry
import * as Lucide from 'lucide-react/dist/esm/lucide-react.js';
import type React from 'react';
import { wrapLucide } from '../services/blockIcons';

export const ArrowDown = wrapLucide('ArrowDown', Lucide.ArrowDown as React.ComponentType<any>);
export const ArrowRight = wrapLucide('ArrowRight', Lucide.ArrowRight as React.ComponentType<any>);
export const ArrowUp = wrapLucide('ArrowUp', Lucide.ArrowUp as React.ComponentType<any>);
export const Bookmark = wrapLucide('Bookmark', Lucide.Bookmark as React.ComponentType<any>);
export const Check = wrapLucide('Check', Lucide.Check as React.ComponentType<any>);
export const ChevronDown = wrapLucide('ChevronDown', Lucide.ChevronDown as React.ComponentType<any>);
export const CircleCheck = wrapLucide('CircleCheck', Lucide.CircleCheck as React.ComponentType<any>);
export const CircleX = wrapLucide('CircleX', Lucide.CircleX as React.ComponentType<any>);
export const Copy = wrapLucide('Copy', Lucide.Copy as React.ComponentType<any>);
export const Eye = wrapLucide('Eye', Lucide.Eye as React.ComponentType<any>);
export const EyeOff = wrapLucide('EyeOff', Lucide.EyeOff as React.ComponentType<any>);
export const FileText = wrapLucide('FileText', Lucide.FileText as React.ComponentType<any>);
export const Folder = wrapLucide('Folder', Lucide.Folder as React.ComponentType<any>);
export const GitCommitHorizontal = wrapLucide('GitCommitHorizontal', Lucide.GitCommitHorizontal as React.ComponentType<any>);
export const Grid2x2 = wrapLucide('Grid2x2', Lucide.Grid2x2 as React.ComponentType<any>);
export const Heart = wrapLucide('Heart', Lucide.Heart as React.ComponentType<any>);
export const House = wrapLucide('House', Lucide.House as React.ComponentType<any>);
export const Info = wrapLucide('Info', Lucide.Info as React.ComponentType<any>);
export const Link2 = wrapLucide('Link2', Lucide.Link2 as React.ComponentType<any>);
export const Minus = wrapLucide('Minus', Lucide.Minus as React.ComponentType<any>);
export const Plus = wrapLucide('Plus', Lucide.Plus as React.ComponentType<any>);
export const RefreshCw = wrapLucide('RefreshCw', Lucide.RefreshCw as React.ComponentType<any>);
export const Search = wrapLucide('Search', Lucide.Search as React.ComponentType<any>);
export const Settings2 = wrapLucide('Settings2', Lucide.Settings2 as React.ComponentType<any>);
export const SkipBack = wrapLucide('SkipBack', Lucide.SkipBack as React.ComponentType<any>);
export const SkipForward = wrapLucide('SkipForward', Lucide.SkipForward as React.ComponentType<any>);
export const SmilePlus = wrapLucide('SmilePlus', Lucide.SmilePlus as React.ComponentType<any>);
export const Table2 = wrapLucide('Table2', Lucide.Table2 as React.ComponentType<any>);
export const TriangleAlert = wrapLucide('TriangleAlert', Lucide.TriangleAlert as React.ComponentType<any>);
export const User = wrapLucide('User', Lucide.User as React.ComponentType<any>);
export const X = wrapLucide('X', Lucide.X as React.ComponentType<any>);

// @ts-ignore - real lucide entry (see above)
export * from 'lucide-react/dist/esm/lucide-react.js';
