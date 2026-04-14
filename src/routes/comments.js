const express = require("express");
const comments = require("../repositories/comments");
const posts = require("../repositories/posts");
const { parsePositiveInteger } = require("../lib/http");
const { validateCommentInput } = require("../lib/validators");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

function canDeleteComment(user, comment) {
  return Boolean(user) && (user.role === "admin" || user.id === comment.userId);
}

router.post("/comments", requireAuth, async (req, res) => {
  const postId = parsePositiveInteger(req.body.postId);
  const content = String(req.body.content || "").trim();

  const validationError = validateCommentInput({ postId, content });
  if (validationError) {
    res.status(400).json({ error: validationError });
    return;
  }

  try {
    const post = await posts.findById(postId);
    if (!post) {
      res.status(404).json({ error: "Post not found." });
      return;
    }

    const comment = await comments.create({
      postId,
      userId: req.user.id,
      content
    });

    res.status(201).json(comment);
  } catch (_error) {
    res.status(500).json({ error: "Failed to create comment." });
  }
});

router.delete("/comments/:id", requireAuth, async (req, res) => {
  const commentId = parsePositiveInteger(req.params.id);
  if (!commentId) {
    res.status(400).json({ error: "Invalid comment id." });
    return;
  }

  try {
    const comment = await comments.findById(commentId);
    if (!comment) {
      res.status(404).json({ error: "Comment not found." });
      return;
    }

    if (!canDeleteComment(req.user, comment)) {
      res.status(403).json({ error: "You cannot delete this comment." });
      return;
    }

    await comments.remove(commentId);
    res.json({ message: "Comment deleted." });
  } catch (_error) {
    res.status(500).json({ error: "Failed to delete comment." });
  }
});

module.exports = router;
