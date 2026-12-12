import { Injectable, OnModuleInit } from '@nestjs/common';

@Injectable()
export class RpmService implements OnModuleInit {
  private total_request_count = 0;
  private request_count = 0;
  private request_per_minute = 0;

  onModuleInit() {
    setInterval(() => {
      this.request_per_minute = this.request_count;
      this.request_count = 0;
    }, 60_000);
    setInterval(() => {
      this.total_request_count = 0;
    }, 86400000);
  }

  increment() {
    this.request_count++;
    this.total_request_count++;
  }

  get_request_per_minute(): number {
    return this.request_per_minute;
  }

  get_total_request_count(): number {
    return this.total_request_count;
  }
}
