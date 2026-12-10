import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { EXPERIENCE } from '../../../../data/experience';


@Component({
  selector: 'app-work-exp',
  imports: [CommonModule],
  templateUrl: 'work-exp.html',
  styleUrls: ['./work-exp.scss'],
})
export class WorkExpComponent {
  experiences = EXPERIENCE;
}
