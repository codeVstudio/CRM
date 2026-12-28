import { useState, useMemo } from 'react';
import { ChevronDown, ChevronRight, CheckSquare, Square, ShieldAlert } from 'lucide-react';
import { Badge, Button, Switch } from '@/components/ui';

export interface CatalogAction {
  action: string;
  key: string;
  label: string;
  is_sensitive: boolean;
}

export interface CatalogModule {
  key: string;
  label: string;
  group: string;
  actions: CatalogAction[];
}

interface PermissionConfiguratorProps {
  catalog: CatalogModule[];
  moduleAccess: Record<string, boolean>;
  selectedPermissions: Set<string>;
  onChange: (nextModules: Record<string, boolean>, nextPermissions: Set<string>) => void;
  allowedToGrant?: Set<string> | null;
  readOnly?: boolean;
}

export function PermissionConfigurator({
  catalog,
  moduleAccess,
  selectedPermissions,
  onChange,
  allowedToGrant = null,
  readOnly = false,
}: PermissionConfiguratorProps) {
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(catalog.slice(0, 3).map((m) => m.key)));
  const [filterText, setFilterText] = useState('');

  const canModifyPerm = (key: string) => {
    if (readOnly) return false;
    if (!allowedToGrant || allowedToGrant.has('*')) return true;
    return allowedToGrant.has(key);
  };

  const filteredCatalog = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return catalog;
    return catalog.filter(
      (m) =>
        m.label.toLowerCase().includes(q) ||
        m.group.toLowerCase().includes(q) ||
        m.actions.some((a) => a.label.toLowerCase().includes(q))
    );
  }, [catalog, filterText]);

  const grouped = useMemo(() => {
    const map = new Map<string, CatalogModule[]>();
    for (const mod of filteredCatalog) {
      const list = map.get(mod.group) || [];
      list.push(mod);
      map.set(mod.group, list);
    }
    return Array.from(map.entries());
  }, [filteredCatalog]);

  const summary = useMemo(() => {
    let enabledModules = 0;
    let totalPerms = 0;
    let sensitivePerms = 0;
    for (const m of catalog) {
      const isModOn = moduleAccess[m.key] !== false && m.actions.some((a) => selectedPermissions.has(a.key));
      if (isModOn || moduleAccess[m.key] === true) enabledModules += 1;
      for (const a of m.actions) {
        if (selectedPermissions.has(a.key) && moduleAccess[m.key] !== false) {
          totalPerms += 1;
          if (a.is_sensitive) sensitivePerms += 1;
        }
      }
    }
    return { enabledModules, totalModules: catalog.length, totalPerms, sensitivePerms };
  }, [catalog, moduleAccess, selectedPermissions]);

  const toggleExpand = (key: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleGlobalAll = (enable: boolean) => {
    if (readOnly) return;
    const nextMods: Record<string, boolean> = {};
    const nextPerms = new Set(selectedPermissions);
    for (const m of catalog) {
      nextMods[m.key] = enable;
      for (const a of m.actions) {
        if (!canModifyPerm(a.key)) continue;
        if (enable) nextPerms.add(a.key);
        else nextPerms.delete(a.key);
      }
    }
    onChange(nextMods, nextPerms);
  };

  const handleModuleToggle = (mod: CatalogModule, enable: boolean) => {
    if (readOnly) return;
    const nextMods = { ...moduleAccess, [mod.key]: enable };
    const nextPerms = new Set(selectedPermissions);
    for (const a of mod.actions) {
      if (!canModifyPerm(a.key)) continue;
      if (enable) nextPerms.add(a.key);
      else nextPerms.delete(a.key);
    }
    onChange(nextMods, nextPerms);
  };

  const handleActionToggle = (mod: CatalogModule, actionKey: string, enable: boolean) => {
    if (!canModifyPerm(actionKey)) return;
    const nextPerms = new Set(selectedPermissions);
    if (enable) nextPerms.add(actionKey);
    else nextPerms.delete(actionKey);
    const hasAny = mod.actions.some((a) => nextPerms.has(a.key));
    const nextMods = { ...moduleAccess, [mod.key]: hasAny ? true : moduleAccess[mod.key] === true ? false : false };
    onChange(nextMods, nextPerms);
  };

  return (
    <div className="space-y-4">
      {/* Live Summary & Global Actions */}
      <div className="p-3.5 rounded-2xl bg-cv-surface-subtle border border-cv-border flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge variant="primary">
            {summary.enabledModules}/{summary.totalModules} modules
          </Badge>
          <Badge variant="success">{summary.totalPerms} permissions</Badge>
          {summary.sensitivePerms > 0 && (
            <Badge variant="warning">
              <ShieldAlert size={11} />
              {summary.sensitivePerms} sensitive
            </Badge>
          )}
        </div>
        {!readOnly && (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Filter modules..."
              className="px-2.5 py-1 text-xs rounded-lg border border-cv-border bg-cv-surface text-cv-text-primary placeholder:text-cv-text-muted focus:outline-none focus:border-cv-primary"
            />
            <Button type="button" size="sm" variant="outline" onClick={() => handleGlobalAll(true)}>
              Select All
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => handleGlobalAll(false)}>
              Deselect All
            </Button>
          </div>
        )}
      </div>

      {/* Expandable Modules */}
      <div className="space-y-4 max-h-[420px] overflow-y-auto pr-1">
        {grouped.map(([groupName, mods]) => (
          <div key={groupName} className="space-y-2">
            <p className="text-[10px] font-mono font-semibold uppercase tracking-widest text-cv-text-muted px-1">
              {groupName}
            </p>
            {mods.map((mod) => {
              const isOpen = expanded.has(mod.key);
              const enabledCount = mod.actions.filter((a) => selectedPermissions.has(a.key)).length;
              const isModEnabled = moduleAccess[mod.key] !== false && (moduleAccess[mod.key] === true || enabledCount > 0);
              const allChecked = mod.actions.length > 0 && enabledCount === mod.actions.length;

              return (
                <div
                  key={mod.key}
                  className="rounded-xl border border-cv-border bg-cv-surface overflow-hidden"
                >
                  <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-cv-surface-hover transition-colors">
                    <button
                      type="button"
                      onClick={() => toggleExpand(mod.key)}
                      className="flex items-center gap-2.5 flex-1 text-left cursor-pointer min-w-0"
                    >
                      {isOpen ? (
                        <ChevronDown size={15} className="text-cv-text-muted shrink-0" />
                      ) : (
                        <ChevronRight size={15} className="text-cv-text-muted shrink-0" />
                      )}
                      <span className="text-sm font-medium text-cv-text-primary truncate">
                        {mod.label}
                      </span>
                      <Badge variant={isModEnabled ? 'primary' : 'neutral'} size="sm">
                        {isModEnabled ? `${enabledCount}/${mod.actions.length}` : 'Off'}
                      </Badge>
                    </button>

                    {!readOnly && (
                      <div className="flex items-center gap-3 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleModuleToggle(mod, !allChecked)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-cv-primary hover:underline cursor-pointer"
                        >
                          {allChecked ? <CheckSquare size={13} /> : <Square size={13} />}
                          {allChecked ? 'Clear' : 'All'}
                        </button>
                        <Switch
                          checked={isModEnabled}
                          onChange={(next) => handleModuleToggle(mod, next)}
                        />
                      </div>
                    )}
                  </div>

                  {isOpen && (
                    <div className="px-4 py-3 border-t border-cv-border-subtle bg-cv-surface-subtle grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {mod.actions.map((act) => {
                        const checked = selectedPermissions.has(act.key) && moduleAccess[mod.key] !== false;
                        const editable = canModifyPerm(act.key);
                        return (
                          <label
                            key={act.key}
                            className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs transition-colors ${
                              checked
                                ? 'bg-cv-primary-light border-cv-primary-border text-cv-text-primary'
                                : 'bg-cv-surface border-cv-border text-cv-text-secondary'
                            } ${editable ? 'cursor-pointer hover:border-cv-primary-border' : 'opacity-60 cursor-not-allowed'}`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={!editable}
                              onChange={(e) => handleActionToggle(mod, act.key, e.target.checked)}
                              className="accent-[var(--cv-accent)] rounded"
                            />
                            <span className="flex-1 truncate">{act.label}</span>
                            {act.is_sensitive && (
                              <span className="text-[10px] font-mono text-cv-warning" title="Sensitive permission">
                                •
                              </span>
                            )}
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
