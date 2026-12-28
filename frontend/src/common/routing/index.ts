import type { ComponentType } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { NavGroupKey } from '@/app/moduleRegistry';

export interface ModuleRouteDefinition {
  path: string;
  element: ComponentType;
  moduleId?: string;
  permission?: string;
  isPublic?: boolean;
}

export interface ModuleDefinition {
  id: string;
  label: string;
  path: string;
  group: NavGroupKey;
  icon: LucideIcon;
  shortcut?: string;
  showInNav?: boolean;
  keywords?: string;
  routes: ModuleRouteDefinition[];
}

/**
 * Helper used by feature modules (`frontend/src/features/<name>/module.ts`) to
 * self-register navigation and routes without modifying common App/registry files.
 */
export function defineModule(definition: ModuleDefinition): ModuleDefinition {
  return definition;
}

const moduleGlob = import.meta.glob<{ default?: ModuleDefinition }>(
  '../../features/*/module.ts',
  { eager: true }
);

export function getDiscoveredModules(): ModuleDefinition[] {
  return Object.values(moduleGlob)
    .map((mod) => mod.default)
    .filter((def): def is ModuleDefinition => Boolean(def && def.id && Array.isArray(def.routes)));
}
