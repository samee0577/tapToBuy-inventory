/**
 * Re-exported so app code and the shadcn components (which import `cn` directly)
 * share one class-merging implementation, and so `components.json`'s `utils`
 * alias keeps working for newly added components.
 */
export { cn } from 'cn';
