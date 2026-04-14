const postList = document.getElementById("post-list");
const postCount = document.getElementById("post-count");
const detailTitle = document.getElementById("detail-title");
const detailMeta = document.getElementById("detail-meta");
const detailContent = document.getElementById("detail-content");
const detailActions = document.getElementById("detail-actions");
const commentList = document.getElementById("comment-list");
const blogUser = document.getElementById("blog-user");
const postForm = document.getElementById("post-form");
const commentForm = document.getElementById("comment-form");
const refreshButton = document.getElementById("refresh-posts");
const logoutButton = document.getElementById("logout-blog");

let currentUser = null;
let selectedPost = null;
let posts = [];

function t(key, vars = {}) {
  return window.CYA_I18N.t(key, vars);
}

async function readJson(response) {
  try {
    return await response.json();
  } catch (_error) {
    return {};
  }
}

async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    credentials: "same-origin",
    ...options
  });
  const data = await readJson(response);

  if (!response.ok) {
    throw new Error(data.error || "Request failed.");
  }

  return data;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function setUserState() {
  if (!currentUser) {
    blogUser.textContent = t("blog.publicReader");
    postForm.style.display = "none";
    commentForm.style.display = "none";
    if (logoutButton) {
      logoutButton.style.display = "none";
    }
    return;
  }

  blogUser.textContent = `${currentUser.username} (${currentUser.role}) | ${currentUser.email}`;
  postForm.style.display = "grid";
  commentForm.style.display = "grid";
  if (logoutButton) {
    logoutButton.style.display = "inline-flex";
  }
}

async function loadMe() {
  try {
    currentUser = await requestJson("/api/users/me");
    setUserState();
  } catch (_error) {
    currentUser = null;
    setUserState();
  }
}

function renderPosts() {
  postCount.textContent =
    posts.length === 1 ? t("blog.count.one") : t("blog.count.other", { count: String(posts.length) });

  postList.innerHTML = posts
    .map(
      (post) => `
        <button class="post-card ${selectedPost && selectedPost.id === post.id ? "is-active" : ""}" data-post-id="${post.id}">
          <div class="post-card-top">
            <span class="pill">${post.isInternal ? t("blog.internal") : t("blog.public")}</span>
            <span class="sidebar-copy">${new Date(post.createdAt).toLocaleString()}</span>
          </div>
          <strong>${escapeHtml(post.title)}</strong>
          <p>${escapeHtml(post.content.slice(0, 140))}${post.content.length > 140 ? "..." : ""}</p>
          <span class="sidebar-copy">${t("blog.by")} ${escapeHtml(post.authorUsername)} (${escapeHtml(post.authorRole)})</span>
        </button>
      `
    )
    .join("");

  postList.querySelectorAll("[data-post-id]").forEach((button) => {
    button.addEventListener("click", () => {
      openPost(Number(button.getAttribute("data-post-id")));
    });
  });
}

function renderPostDetail(post) {
  if (!post) {
    detailTitle.textContent = t("blog.select");
    detailMeta.textContent = t("blog.selectPrompt");
    detailContent.innerHTML = "";
    commentList.innerHTML = "";
    detailActions.innerHTML = "";
    return;
  }

  detailTitle.textContent = post.title;
  detailMeta.textContent = `${post.authorUsername} (${post.authorRole}) | ${new Date(post.createdAt).toLocaleString()} | ${post.isInternal ? t("blog.internal") : t("blog.public")}`;
  detailContent.innerHTML = `<p>${escapeHtml(post.content).replaceAll("\n", "<br />")}</p>`;
  commentList.innerHTML = (post.comments || [])
    .map(
      (comment) => `
        <article class="comment-card">
          <div class="comment-top">
            <strong>${escapeHtml(comment.username)}</strong>
            <span class="sidebar-copy">${new Date(comment.createdAt).toLocaleString()}</span>
          </div>
          <p>${escapeHtml(comment.content)}</p>
          ${
            currentUser && (currentUser.role === "admin" || currentUser.id === comment.userId)
              ? `<button class="link-button" data-delete-comment="${comment.id}">${t("blog.deleteComment")}</button>`
              : ""
          }
        </article>
      `
    )
    .join("");

  detailActions.innerHTML =
    currentUser && (currentUser.role === "admin" || currentUser.id === post.authorId)
      ? `
        <button class="ghost-button" id="edit-post-button">${t("blog.quickEdit")}</button>
        <button class="ghost-button" id="delete-post-button">${t("blog.delete")}</button>
      `
      : "";

  const deleteButton = document.getElementById("delete-post-button");
  if (deleteButton) {
    deleteButton.addEventListener("click", async () => {
      const response = await fetch(`/api/posts/${post.id}`, {
        method: "DELETE",
        credentials: "same-origin"
      });

      if (response.ok) {
        selectedPost = null;
        await loadPosts();
      }
    });
  }

  const editButton = document.getElementById("edit-post-button");
  if (editButton) {
    editButton.addEventListener("click", async () => {
      const nextTitle = window.prompt(t("blog.updateTitle"), post.title);
      if (nextTitle === null) {
        return;
      }

      const nextContent = window.prompt(t("blog.updateContent"), post.content);
      if (nextContent === null) {
        return;
      }

      const response = await fetch(`/api/posts/${post.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json"
        },
        credentials: "same-origin",
        body: JSON.stringify({
          title: nextTitle,
          content: nextContent,
          isInternal: post.isInternal
        })
      });

      if (response.ok) {
        await openPost(post.id);
        await loadPosts();
      }
    });
  }

  commentList.querySelectorAll("[data-delete-comment]").forEach((button) => {
    button.addEventListener("click", async () => {
      const response = await fetch(
        `/api/comments/${Number(button.getAttribute("data-delete-comment"))}`,
        {
          method: "DELETE",
          credentials: "same-origin"
        }
      );

      if (response.ok) {
        await openPost(post.id);
      }
    });
  });
}

async function openPost(postId) {
  try {
    selectedPost = await requestJson(`/api/posts/${postId}`);
    renderPosts();
    renderPostDetail(selectedPost);
  } catch (_error) {
    return;
  }
}

async function loadPosts() {
  try {
    posts = await requestJson("/api/posts");
  } catch (_error) {
    posts = [];
  }
  renderPosts();

  if (selectedPost) {
    const current = posts.find((post) => post.id === selectedPost.id);
    if (current) {
      await openPost(selectedPost.id);
      return;
    }
  }

  if (posts.length > 0) {
    await openPost(posts[0].id);
    return;
  }

  renderPostDetail(null);
}

postForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(postForm);

  try {
    await requestJson("/api/posts", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        title: String(formData.get("title") || ""),
        content: String(formData.get("content") || ""),
        isInternal: formData.get("isInternal") === "on"
      })
    });
    postForm.reset();
    await loadPosts();
  } catch (error) {
    blogUser.textContent = error.message;
  }
});

commentForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!selectedPost) {
    return;
  }

  const formData = new FormData(commentForm);
  try {
    await requestJson("/api/comments", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        postId: selectedPost.id,
        content: String(formData.get("content") || "")
      })
    });
    commentForm.reset();
    await openPost(selectedPost.id);
  } catch (error) {
    detailMeta.textContent = error.message;
  }
});

refreshButton.addEventListener("click", async () => {
  await loadPosts();
});

logoutButton?.addEventListener("click", async () => {
  await requestJson("/api/logout", {
    method: "POST"
  });
  currentUser = null;
  setUserState();
  await loadPosts();
});

document.addEventListener("cya:language-changed", () => {
  setUserState();
  renderPosts();
  renderPostDetail(selectedPost);
});

(async () => {
  await loadMe();
  await loadPosts();
})();
