import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { METRICS_NAMESPACE } from '@it011/contracts';
import { Counter, Gauge, Histogram, Registry, collectDefaultMetrics } from 'prom-client';
import { AppConfigService } from '../config/app-config.service';
import { SERVICE_ROLE, type ServiceRole } from '../tokens';

/**
 * Prometheus metrike - zakljucano DEC-09.
 *
 * 08-SECURITY-AND-OPERATIONS.md par. 47, par. 51.
 *
 * PHASE 0: default process metrike, HTTP metrike i stanje zavisnosti.
 * Poslovne metrike (Graph ingestion, SLA, outbox) dodaju se u fazama koje
 * uvode te funkcionalnosti.
 */
@Injectable()
export class MetricsService implements OnModuleInit {
  readonly registry = new Registry();

  private readonly serviceInfo: Gauge<'service' | 'version' | 'environment'>;
  private readonly dependencyUp: Gauge<'dependency'>;
  private readonly httpRequests: Counter<'method' | 'route' | 'status'>;
  private readonly httpDuration: Histogram<'method' | 'route' | 'status'>;
  private readonly workerHeartbeat: Gauge<string>;

  constructor(
    private readonly config: AppConfigService,
    @Inject(SERVICE_ROLE) private readonly role: ServiceRole,
  ) {
    this.registry.setDefaultLabels({ service: this.role });

    collectDefaultMetrics({
      register: this.registry,
      prefix: METRICS_NAMESPACE + '_',
    });

    this.serviceInfo = new Gauge({
      name: METRICS_NAMESPACE + '_service_info',
      help: 'Informacije o servisu; vrednost je uvek 1.',
      labelNames: ['service', 'version', 'environment'],
      registers: [this.registry],
    });

    this.dependencyUp = new Gauge({
      name: METRICS_NAMESPACE + '_dependency_up',
      help: 'Stanje kriticne zavisnosti: 1 = dostupna, 0 = nedostupna.',
      labelNames: ['dependency'],
      registers: [this.registry],
    });

    this.httpRequests = new Counter({
      name: METRICS_NAMESPACE + '_http_requests_total',
      help: 'Ukupan broj obradjenih HTTP zahteva.',
      labelNames: ['method', 'route', 'status'],
      registers: [this.registry],
    });

    this.httpDuration = new Histogram({
      name: METRICS_NAMESPACE + '_http_request_duration_seconds',
      help: 'Trajanje HTTP zahteva u sekundama.',
      labelNames: ['method', 'route', 'status'],
      buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
      registers: [this.registry],
    });

    this.workerHeartbeat = new Gauge({
      name: METRICS_NAMESPACE + '_worker_heartbeat_timestamp_seconds',
      help: 'Unix timestamp poslednjeg uspesnog worker heartbeat-a.',
      registers: [this.registry],
    });
  }

  onModuleInit(): void {
    this.serviceInfo.set(
      {
        service: this.role,
        version: this.config.appVersion,
        environment: this.config.appEnv,
      },
      1,
    );
  }

  setDependencyState(dependency: string, up: boolean): void {
    this.dependencyUp.set({ dependency }, up ? 1 : 0);
  }

  observeHttpRequest(method: string, route: string, status: number, durationSeconds: number): void {
    const labels = { method, route, status: String(status) };
    this.httpRequests.inc(labels);
    this.httpDuration.observe(labels, durationSeconds);
  }

  recordWorkerHeartbeat(): void {
    this.workerHeartbeat.set(Date.now() / 1000);
  }

  async render(): Promise<string> {
    return this.registry.metrics();
  }

  get contentType(): string {
    return this.registry.contentType;
  }
}
