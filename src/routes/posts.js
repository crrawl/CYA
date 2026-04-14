const express = require("express");
const comments = require("../repositories/comments");
const posts = require("../repositories/posts");
const { parsePositiveInteger } = require("../lib/http");
const { validatePostInput } = require("../lib/validators");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

function canManagePost(user, post) {
  return Boolean(user) && (user.role === "admin" || user.id === post.authorId);
}

function getPostPayload(req, existingPost = null) {
  const title =
    req.body.title === undefined && existingPost ? existingPost.title : String(req.body.title || "").trim();
  const content =
    req.body.content === undefined && existingPost
      ? existingPost.content
      : String(req.body.content || "").trim();
  const requestedInternal =
    req.body.isInternal === undefined && existingPost ? existingPost.isInternal : Boolean(req.body.isInternal);

  return {
    title,
    content,
    // Only admins can set or preserve internal visibility through the API.
    isInternal: req.user?.role === "admin" ? requestedInternal : false
  };
}

router.get("/posts", async (req, res) => {
  try {
    res.json(await posts.list(req.user));
  } catch (_error) {
    res.status(500).json({ error: "Failed to load posts." });
  }
});

router.get("/posts/:id", async (req, res) => {
  const postId = parsePositiveInteger(req.params.id);
  if (!postId) {
    res.status(400).json({ error: "Invalid post id." });
    return;
  }

  try {
    const post = await posts.findById(postId);
    if (!post) {
      res.status(404).json({ error: "Post not found." });
      return;
    }

    if (post.isInternal && !req.user) {
      res.status(403).json({ error: "Login required for internal posts." });
      return;
    }

    res.json({
      ...post,
      comments: await comments.listByPostId(postId)
    });
  } catch (_error) {
    res.status(500).json({ error: "Failed to load post." });
  }
});

router.post("/posts", requireAuth, async (req, res) => {
  const { title, content, isInternal } = getPostPayload(req);

  const validationError = validatePostInput({ title, content });
  if (validationError) {
    res.status(400).json({ error: validationError });
    return;
  }

  try {
    const post = await posts.create({
      title,
      content,
      authorId: req.user.id,
      isInternal
    });

    res.status(201).json(post);
  } catch (_error) {
    res.status(500).json({ error: "Failed to create post." });
  }
});

async function updatePost(req, res, isPartial) {
  const postId = parsePositiveInteger(req.params.id);
  if (!postId) {
    res.status(400).json({ error: "Invalid post id." });
    return;
  }

  try {
    const existing = await posts.findById(postId);
    if (!existing) {
      res.status(404).json({ error: "Post not found." });
      return;
    }

    if (!canManagePost(req.user, existing)) {
      res.status(403).json({ error: "You cannot edit this post." });
      return;
    }

    const payload = isPartial
      ? getPostPayload(req, existing)
      : getPostPayload(req, { title: "", content: "", isInternal: existing.isInternal });

    const validationError = validatePostInput({
      title: payload.title,
      content: payload.content
    });
    if (validationError) {
      res.status(400).json({ error: validationError });
      return;
    }

    res.json(await posts.update(postId, payload));
  } catch (_error) {
    res.status(500).json({ error: isPartial ? "Failed to patch post." : "Failed to update post." });
  }
}

router.put("/posts/:id", requireAuth, async (req, res) => {
  await updatePost(req, res, false);
});

router.patch("/posts/:id", requireAuth, async (req, res) => {
  await updatePost(req, res, true);
});

router.delete("/posts/:id", requireAuth, async (req, res) => {
  const postId = parsePositiveInteger(req.params.id);
  if (!postId) {
    res.status(400).json({ error: "Invalid post id." });
    return;
  }

  try {
    const existing = await posts.findById(postId);
    if (!existing) {
      res.status(404).json({ error: "Post not found." });
      return;
    }

    if (!canManagePost(req.user, existing)) {
      res.status(403).json({ error: "You cannot delete this post." });
      return;
    }

    await posts.remove(postId);
    res.json({ message: "Post deleted." });
  } catch (_error) {
    res.status(500).json({ error: "Failed to delete post." });
  }
});

module.exports = router;
