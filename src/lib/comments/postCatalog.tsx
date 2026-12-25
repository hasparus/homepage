import { visiblePosts } from "../../build-time/posts";

import { commentsConfigured } from "./availability";
import { postAllowsComments } from "./config";

export const discussionPosts = new Map(
  visiblePosts.map(({ module: { frontmatter } }) => [
    frontmatter.path,
    {
      acceptsComments: commentsConfigured && postAllowsComments(frontmatter),
      sendsWebmentions:
        commentsConfigured && !frontmatter.hidden && !frontmatter.draft,
    },
  ]),
);
