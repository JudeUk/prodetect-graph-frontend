
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { SchemaService } from '../../core/services/schema.services';
import { AuthService } from '../../core/services/auth.service';
import { EntitySchema } from '../../models/schema.model';

@Component({
  selector: 'app-entities',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './entities.html',
  styleUrl: './entities.scss'
})
export class Entities implements OnInit {

  private schemaService = inject(SchemaService);
  private changeDetector = inject(ChangeDetectorRef);
  private auth = inject(AuthService);

  institutionId = '';
  entities: EntitySchema[] = [];
  loading = false;
  errorMessage = '';

  ngOnInit(): void {
    this.institutionId = this.auth.institutionId ?? '';
    this.loadEntities();
  }

  loadEntities(): void {
    this.loading = true;
    this.errorMessage = '';

    this.schemaService.getSchemas(this.institutionId).subscribe({
      next: (data) => {
        this.entities = data;
        this.loading = false;
        this.changeDetector.markForCheck();
      },
      error: () => {
        this.errorMessage = 'Could not load entities.';
        this.loading = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  getFieldCount(entity: EntitySchema): number {
    try {
      return JSON.parse(entity.fieldsJson).length;
    } catch {
      return 0;
    }
  }

  deleteEntity(entity: EntitySchema): void {
    const confirmed = confirm(
      `Delete the ${entity.label} entity schema?`
    );

    if (!confirmed) return;

    this.schemaService.deleteSchema(entity.id).subscribe({
      next: () => {
        this.entities = this.entities.filter(e => e.id !== entity.id);
        this.changeDetector.markForCheck();
      },
      error: () => {
        this.errorMessage = 'Could not delete entity. Please try again.';
        this.changeDetector.markForCheck();
      }
    });
  }
}
