import { Component, computed } from '@angular/core';
import { RouterModule } from '@angular/router';
import { PROFILE } from '../../data/profile';
import { SKILL_DOMAIN, SKILL_ICONS, SKILL_ICONS_MONO, SKILLS } from '../../data/skills';
import { BlogCardComponent } from '../../components/blog-card/blog-card.component';
import { ProjectCarouselComponent } from '../../components/project-carousel/project-carousel.component';
import { BlogService } from '../../services/blog.service';
import { Journey } from './journey/journey';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterModule, BlogCardComponent, ProjectCarouselComponent, Journey],
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.scss'],
})
export class HomeComponent {
  readonly blogPosts = this.blogService.blogPosts;
  readonly urls = PROFILE.links;
  // Three desktop columns; `position` keeps the list order when columns collapse
  readonly skillColumns = [0, 1, 2].map((column) =>
    SKILLS.map((skill, position) => ({ ...skill, position })).filter(
      ({ position }) => position % 3 === column,
    ),
  );
  readonly skillDomain = SKILL_DOMAIN;
  readonly skillIcons = SKILL_ICONS;
  readonly monoSkillIcons = SKILL_ICONS_MONO;

  readonly pinnedPosts = computed(() => this.blogPosts().filter((post) => post.pinned));

  readonly latestPost = computed(() => this.blogPosts()?.[0]);

  readonly recentPosts = computed(() => this.blogPosts()?.slice(0, 6) || []);

  constructor(private readonly blogService: BlogService) {}

  scrollToSection(sectionId: string): void {
    const element = document.getElementById(sectionId);
    if (element) {
      const offset = 80; // Offset for any fixed headers or spacing
      const elementPosition = element.getBoundingClientRect().top;
      const offsetPosition = elementPosition + window.pageYOffset - offset;

      window.scrollTo({
        top: offsetPosition,
        behavior: 'smooth',
      });
    }
  }
}
