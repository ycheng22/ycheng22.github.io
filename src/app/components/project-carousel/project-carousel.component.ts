import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { PROJECT_GROUPS, PROJECTS } from '../../data/projects';
import { ProjectGroup } from '../../data/types';

@Component({
  selector: 'app-project-carousel',
  standalone: true,
  imports: [RouterLink],
  host: { class: 'block' },
  templateUrl: './project-carousel.component.html',
  styleUrls: ['./project-carousel.component.scss'],
})
export class ProjectCarouselComponent {
  readonly projects = PROJECTS;
  readonly groups = (Object.keys(PROJECT_GROUPS) as ProjectGroup[]).map((id) => ({
    id,
    label: PROJECT_GROUPS[id],
    start: PROJECTS.findIndex((project) => project.group === id),
    span: PROJECTS.filter((project) => project.group === id).length,
  }));

  private hoverTimer?: ReturnType<typeof setTimeout>;

  private readonly track = viewChild.required<ElementRef<HTMLElement>>('track');

  /** Index of the first card in view; fractional while scrolling */
  readonly position = signal(0);
  /** How many cards fit in the track (3 on desktop, about 1 on phones) */
  readonly visible = signal(3);

  readonly atStart = computed(() => this.position() < 0.05);
  readonly atEnd = computed(() => this.position() + this.visible() > this.projects.length - 0.05);
  /** The part of the rail that is on screen, in percent of the rail */
  readonly window = computed(() => {
    const count = this.projects.length;
    return {
      left: (this.position() / count) * 100,
      width: (Math.min(this.visible(), count) / count) * 100,
    };
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    destroyRef.onDestroy(() => this.cancelHover());
    afterNextRender(() => {
      const track = this.track().nativeElement;
      let frame = 0;
      const measure = () => {
        frame = 0;
        const { step, width, gap } = this.metrics();
        this.position.set(track.scrollLeft / step);
        this.visible.set((width + gap) / step);
      };
      const schedule = () => {
        if (!frame) frame = requestAnimationFrame(measure);
      };
      track.addEventListener('scroll', schedule, { passive: true });
      const resize = new ResizeObserver(schedule);
      resize.observe(track);
      measure();
      destroyRef.onDestroy(() => {
        track.removeEventListener('scroll', schedule);
        resize.disconnect();
        cancelAnimationFrame(frame);
      });
    });
  }

  isInView(index: number): boolean {
    const middle = index + 0.5;
    return middle > this.position() && middle < this.position() + this.visible();
  }

  /** Mouse only: a short pause, so sweeping across the rail doesn't make the track jump */
  hover(event: PointerEvent, index: number): void {
    if (event.pointerType !== 'mouse') return;
    this.cancelHover();
    this.hoverTimer = setTimeout(() => this.scrollToIndex(index), 120);
  }

  cancelHover(): void {
    clearTimeout(this.hoverTimer);
  }

  scrollToIndex(index: number): void {
    const track = this.track().nativeElement;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    track.scrollTo({ left: index * this.metrics().step, behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  previous(): void {
    this.scrollToIndex(Math.max(0, Math.ceil(this.currentIndex() - 0.05) - 1));
  }

  next(): void {
    this.scrollToIndex(Math.min(this.projects.length - 1, Math.floor(this.currentIndex() + 0.05) + 1));
  }

  /** Read live from the DOM, so a click mid-scroll steps from where the track really is */
  private currentIndex(): number {
    return this.track().nativeElement.scrollLeft / this.metrics().step;
  }

  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'ArrowLeft') this.previous();
    else if (event.key === 'ArrowRight') this.next();
    else return;
    event.preventDefault();
  }

  /** Card pitch and the track's inner width, read from the DOM */
  private metrics(): { step: number; width: number; gap: number } {
    const track = this.track().nativeElement;
    const style = getComputedStyle(track);
    const gap = parseFloat(style.columnGap) || 0;
    const card = track.firstElementChild as HTMLElement | null;
    const width = track.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    return { step: (card?.offsetWidth ?? width) + gap, width, gap };
  }
}
