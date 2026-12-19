import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { toApiError } from '../../core/services/api-error';
import { EnvironmentService } from '../../core/services/environment.service';
import { EmptyStateCard } from '../../components/empty-state-card/empty-state-card';
import { NoticeModal } from '../../components/notice-modal/notice-modal';
import { PageHeader } from '../../components/page-header/page-header';

@Component({
  selector: 'app-config-base-page',
  imports: [RouterLink, PageHeader, EmptyStateCard, NoticeModal],
  templateUrl: './config-base.html',
  styleUrl: './config-base.scss',
})
export class ConfigBasePage {
  private readonly envService = inject(EnvironmentService);

  readonly exists = signal<boolean | null>(null);
  readonly loading = signal(false);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);

  readonly editing = signal(false);
  readonly content = signal('');
  readonly confirmDelete = signal(false);

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const res = await this.envService.reload();
      this.exists.set(!!res.base_exists);
    } catch (err) {
      this.error.set(toApiError(err).message);
    } finally {
      this.loading.set(false);
    }
  }

  async edit(): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      if (this.exists()) {
        const file = await this.envService.get('base');
        this.content.set(file.content);
      } else {
        this.content.set(this.template());
      }
      this.editing.set(true);
    } catch (err) {
      this.error.set(toApiError(err).message);
    } finally {
      this.busy.set(false);
    }
  }

  create(): void {
    this.content.set(this.template());
    this.editing.set(true);
    this.error.set(null);
  }

  cancel(): void {
    this.editing.set(false);
    this.content.set('');
  }

  async save(): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await this.envService.save('base', this.content());
      this.editing.set(false);
      await this.load();
    } catch (err) {
      this.error.set(toApiError(err).message);
    } finally {
      this.busy.set(false);
    }
  }

  async doDelete(): Promise<void> {
    this.confirmDelete.set(false);
    this.busy.set(true);
    this.error.set(null);
    try {
      await this.envService.delete('base');
      this.editing.set(false);
      await this.load();
    } catch (err) {
      this.error.set(toApiError(err).message);
    } finally {
      this.busy.set(false);
    }
  }

  private template(): string {
    return [
      '# Shared defaults - loaded for all environments',
      'ORG_DOMAIN=example',
      'AWS_PROFILE=base-profile',
      'AWS_REGION=us-west-2',
      '# BASE_AWS_CLI=native',
      '# WORKSPACE_PATH=/c/Development/workspace',
      '',
    ].join('\n');
  }
}
