import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EnvironmentInfo } from '../../api-gen/models';
import { toApiError } from '../../core/services/api-error';
import { EnvironmentService } from '../../core/services/environment.service';
import { EmptyStateCard } from '../../components/empty-state-card/empty-state-card';
import { NoticeModal } from '../../components/notice-modal/notice-modal';
import { PageHeader } from '../../components/page-header/page-header';
import { StatusBadge } from '../../components/status-badge/status-badge';

@Component({
  selector: 'app-config-envs-page',
  imports: [RouterLink, PageHeader, EmptyStateCard, NoticeModal, StatusBadge],
  templateUrl: './config-envs.html',
  styleUrl: './config-envs.scss',
})
export class ConfigEnvsPage {
  private readonly envService = inject(EnvironmentService);

  readonly environments = signal<EnvironmentInfo[] | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly busy = signal(false);

  // Editor
  readonly editing = signal(false);
  readonly isNew = signal(false);
  readonly envName = signal('');
  readonly content = signal('');
  readonly originalName = signal('');

  // Confirm delete
  readonly pendingDelete = signal<EnvironmentInfo | null>(null);

  readonly sorted = computed(() => {
    const all = this.environments() ?? [];
    return [...all].sort((a, b) => a.env.localeCompare(b.env));
  });

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const res = await this.envService.reload();
      this.environments.set(res.environments);
    } catch (err) {
      this.error.set(toApiError(err).message);
    } finally {
      this.loading.set(false);
    }
  }

  startCreate(): void {
    this.isNew.set(true);
    this.envName.set('');
    this.content.set(this.template());
    this.originalName.set('');
    this.editing.set(true);
    this.error.set(null);
  }

  async startEdit(env: EnvironmentInfo): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      const file = await this.envService.get(env.env);
      this.isNew.set(false);
      this.envName.set(file.env);
      this.originalName.set(file.env);
      this.content.set(file.content);
      this.editing.set(true);
    } catch (err) {
      this.error.set(toApiError(err).message);
    } finally {
      this.busy.set(false);
    }
  }

  cancelEdit(): void {
    this.editing.set(false);
    this.isNew.set(false);
    this.envName.set('');
    this.content.set('');
    this.originalName.set('');
  }

  async save(): Promise<void> {
    let name = this.envName().trim();
    if (!name) {
      // Si no lo escribió, lo sacamos de AWS_ENVIRONMENT del contenido.
      const m = this.content().match(/^\s*AWS_ENVIRONMENT\s*=\s*([^\s#]+)\s*$/m);
      if (m?.[1]) name = m[1].trim();
    }
    if (!name) {
      this.error.set('El nombre del ambiente es obligatorio (o define AWS_ENVIRONMENT en el contenido).');
      return;
    }
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name) || name === 'base' || name.endsWith('.example')) {
      this.error.set("Nombre inválido. Usa letras/números/._- y no uses 'base' ni '.example'.");
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    try {
      await this.envService.save(name, this.content());
      this.cancelEdit();
      await this.load();
    } catch (err) {
      this.error.set(toApiError(err).message);
    } finally {
      this.busy.set(false);
    }
  }

  askDelete(env: EnvironmentInfo): void {
    this.pendingDelete.set(env);
  }

  cancelDelete(): void {
    this.pendingDelete.set(null);
  }

  async confirmDelete(): Promise<void> {
    const env = this.pendingDelete();
    this.pendingDelete.set(null);
    if (!env) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      await this.envService.delete(env.env);
      if (this.originalName() === env.env) this.cancelEdit();
      await this.load();
    } catch (err) {
      this.error.set(toApiError(err).message);
    } finally {
      this.busy.set(false);
    }
  }

  private template(): string {
    return [
      '# Ambiente <nombre>',
      '# Copia y ajusta los valores necesarios.',
      'AWS_PROFILE=example-profile',
      'AWS_ENVIRONMENT=env',
      'AWS_REGION=us-west-2',
      '# AWS_INSTANCE=',
      '# AWS_CLUSTER=',
      '# DB_PORT=8101',
      '# AWS_HOST=',
      '# DATABRICKS_PORT=4434',
      '# DATABRICKS_HOST=',
      '',
    ].join('\n');
  }
}
