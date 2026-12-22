import { test as base, expect } from '@playwright/test';
import { installCaption, reset, setPaused } from './sg';

// Every TC: reset state (X-Test-Key) + resume dispatcher before, caption banner with the TC id in the video.
export const test = base.extend<{ auto: void }>({
  auto: [
    async ({ page }, use, info) => {
      await reset();
      await setPaused(false);
      await installCaption(page, info.title.split(' ')[0]);
      await use();
    },
    { auto: true },
  ],
});
export { expect };
