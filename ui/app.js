/* =======================================
   MINI INSTAGRAM — APP LOGIC
   Mirrors C++ backend: User management (vector<Vertex>),
   BST search, Queue notifications/requests, Stack messages,
   Linked-list posts
   ======================================= */

// ===== DATA LAYER (migrated to Node.js/MongoDB) =====
const API_URL = 'http://localhost:3000/api';
let db = { users: [] };
let currentUser = null;
let activeProfileUser = null; // Used to track whose profile we are viewing
let activeProfileUserData = null; // Stores the full user data for the profile being viewed

// Fetch all initial data
async function loadDb() {
  try {
    const res = await fetch(`${API_URL}/search?q=`); // Returns all without current
    db.users = await res.json();
  } catch (err) {
    console.error('Failed to load DB:', err);
  }
}

// Replaces saveDb, saving a specific user to MongoDB async
const saveUserToDb = async (userObj) => {
  try {
    await fetch(`${API_URL}/user/${userObj.name}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userObj)
    });
  } catch (err) {
    console.error('Failed to save to DB:', err);
  }
};

// Mirrors C++ getCurrentTime() from Vertex.h
const getCurrentTime = () => {
  const now = new Date();
  const pad = n => String(n).padStart(2, '0');
  let h = now.getHours();
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())} ${pad(h)}:${pad(now.getMinutes())}:${pad(now.getSeconds())} ${ampm}`;
};

const el = id => document.getElementById(id);

// ===== INITIALIZE =====
document.addEventListener("DOMContentLoaded", async () => {
  await loadDb();
  setupAuth();
  setupNavigation();
  setupFeatures();
});

// ===== TOAST SYSTEM =====
function showToast(message, type = 'info') {
  const container = el('toast-container');
  const icons = {
    success: 'fa-solid fa-circle-check',
    error: 'fa-solid fa-circle-xmark',
    info: 'fa-solid fa-circle-info'
  };

  const toast = document.createElement('div');
  toast.className = `floating-toast toast-${type}`;
  toast.innerHTML = `<i class="${icons[type]}"></i><span>${message}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    if (toast.parentNode) toast.parentNode.removeChild(toast);
  }, 3200);
}

// ===== AUTH SYSTEM =====
// Mirrors C++ signInPage() from INSTAGRAM.cpp
function setupAuth() {
  el("go-to-signup").onclick = () => {
    el("login-form").classList.add("hidden");
    el("signup-form").classList.remove("hidden");
    el("auth-card").style.animation = 'none';
    void el("auth-card").offsetHeight;
    el("auth-card").style.animation = 'cardSlideUp 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
  };
  
  el("go-to-login").onclick = () => {
    el("signup-form").classList.add("hidden");
    el("login-form").classList.remove("hidden");
    el("auth-card").style.animation = 'none';
    void el("auth-card").offsetHeight;
    el("auth-card").style.animation = 'cardSlideUp 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
  };

  el("btn-login").onclick = logIn;
  el("btn-signup").onclick = signUp;
  el("btn-logout").onclick = logOut;

  // Enter key support
  el("login-password").addEventListener("keypress", e => { if (e.key === "Enter") logIn(); });
  el("signup-city").addEventListener("keypress", e => { if (e.key === "Enter") signUp(); });

  // Restore session
  const savedSession = localStorage.getItem("mini_insta_session");
  if (savedSession) {
    (async () => {
      try {
        const res = await fetch(`${API_URL}/user/${savedSession}`);
        if (res.ok) {
          currentUser = await res.json();
          loginSuccess();
        }
      } catch(e) {}
    })();
  }
}

function showAuthMessage(msg, isError = false) {
  const msgEl = el("auth-message");
  msgEl.textContent = msg;
  msgEl.className = `toast ${isError ? "error" : "success"}`;
  setTimeout(() => msgEl.classList.add("hidden"), 3500);
}

// Mirrors C++ Users::signUp() — unique name check, password min length
async function signUp() {
  const name = el("signup-username").value.trim();
  const pass = el("signup-password").value.trim();
  const city = el("signup-city").value.trim();

  if (!name || !pass || !city) return showAuthMessage("All fields are required", true);
  if (pass.length < 4) return showAuthMessage("Password must be at least 4 characters", true);

  // Mirrors C++ uniqueName() check
  try {
    const res = await fetch(`${API_URL}/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, password: pass, city })
    });
    const data = await res.json();
    if (!res.ok) {
      return showAuthMessage(data.error || "Signup failed", true);
    }
  } catch(e) {
    return showAuthMessage("Server error", true);
  }

  await loadDb(); // Sync the local DB with the backend so the new user is accessible locally!

  el("signup-username").value = "";
  el("signup-password").value = "";
  el("signup-city").value = "";
  el("go-to-login").click();
  showAuthMessage("Congrats! You are signed in successfully!");
}

// Mirrors C++ Users::logIn() and isExist()
async function logIn() {
  const name = el("login-username").value.trim();
  const pass = el("login-password").value.trim();

  if (!name || !pass) return showAuthMessage("Username and password required", true);

  try {
    const res = await fetch(`${API_URL}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, password: pass })
    });
    
    if (!res.ok) {
      const data = await res.json();
      return showAuthMessage(data.error || "Login failed", true);
    }
    
    currentUser = await res.json();
    localStorage.setItem("mini_insta_session", currentUser.name);
    loginSuccess();
  } catch (e) {
    return showAuthMessage("Server error during login", true);
  }
}

function loginSuccess() {
  el("auth-view").classList.remove("active-view");
  el("dashboard-view").classList.remove("hidden");
  el("dashboard-view").classList.add("active-dash");

  el("user-display-name").textContent = currentUser.name;
  el("sidebar-avatar-letter").textContent = currentUser.name.charAt(0).toUpperCase();
  el("login-username").value = "";
  el("login-password").value = "";

  updateBadge();
  switchSection("home-feed");
  showToast(`Welcome back, ${currentUser.name}!`, 'success');
}

function logOut() {
  showToast('See you soon! 👋', 'info');
  setTimeout(() => {
    currentUser = null;
    localStorage.removeItem("mini_insta_session");
    el("dashboard-view").classList.add("hidden");
    el("dashboard-view").classList.remove("active-dash");
    el("auth-view").classList.add("active-view");
  }, 400);
}

// ===== NAVIGATION =====
// Mirrors C++ instagram() switch-case menu
function setupNavigation() {
  document.querySelectorAll(".nav-link[data-target]").forEach(nav => {
    nav.onclick = (e) => {
      e.preventDefault();
      const targetId = nav.getAttribute("data-target");
      if (targetId === "profile-section") {
        activeProfileUser = null; // Always show own profile when clicked from sidebar
      }
      switchSection(targetId);
    };
  });
}

function switchSection(targetId) {
  // Update nav active states
  document.querySelectorAll(".nav-link").forEach(n => n.classList.remove("active"));
  document.querySelectorAll(`.nav-link[data-target="${targetId}"]`).forEach(n => n.classList.add("active"));

  // Switch content sections with animation
  document.querySelectorAll(".content-section").forEach(sec => {
    sec.classList.remove("active-section");
    sec.style.animation = 'none';
  });
  
  const targetEl = el(targetId);
  targetEl.classList.add("active-section");
  // Trigger reflow then apply animation
  void targetEl.offsetWidth;
  targetEl.style.animation = 'sectionFadeIn 0.5s cubic-bezier(0.4, 0, 0.2, 1)';

  // Render appropriate content (mirrors C++ switch cases 1-9)
  if (targetId === "home-feed") renderFeed("all");
  if (targetId === "search-section") el("search-results").innerHTML = "";
  if (targetId === "notifications-section") renderNotifications();
  if (targetId === "profile-section") {
    // Default to own profile if not set
    if (!activeProfileUser) activeProfileUser = currentUser.name;
    renderProfile(activeProfileUser);
  }
  if (targetId === "messages-section") renderChatLayout();
  if (targetId === "post-section") {
    el("create-avatar-letter").textContent = currentUser.name.charAt(0).toUpperCase();
    el("create-display-name").textContent = currentUser.name;
  }
}

// ===== FEATURES SETUP =====
function setupFeatures() {
  // Feed Tabs
  document.querySelectorAll(".pill-tabs .pill").forEach(tab => {
    tab.onclick = (e) => {
      document.querySelectorAll(".pill-tabs .pill").forEach(t => t.classList.remove("active"));
      e.currentTarget.classList.add("active");
      renderFeed(e.currentTarget.getAttribute("data-feed"));
    };
  });

  // Profile Tabs
  document.querySelectorAll(".profile-tabs .profile-tab").forEach(tab => {
    tab.onclick = (e) => {
      document.querySelectorAll(".profile-tabs .profile-tab").forEach(t => t.classList.remove("active"));
      e.currentTarget.classList.add("active");
      renderProfileContent(e.currentTarget.getAttribute("data-profile-tab"));
    };
  });

  // Search
  el("btn-search").onclick = searchUsers;
  el("search-input").addEventListener("keypress", e => { if (e.key === "Enter") searchUsers(); });

  // Create Post
  el("btn-create-post").onclick = createPost;
  el("media-upload-input").onchange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const url = URL.createObjectURL(file);
      const container = el("media-preview-container");
      container.innerHTML = file.type.startsWith('video') 
        ? `<video src="${url}" controls></video><button class="remove-media-btn" onclick="removeMedia()"><i class="fa-solid fa-xmark"></i></button>`
        : `<img src="${url}"><button class="remove-media-btn" onclick="removeMedia()"><i class="fa-solid fa-xmark"></i></button>`;
      container.classList.remove("hidden");
    }
  };

  // Chat
  el("btn-send-msg").onclick = sendChatMessage;
  el("chat-input").addEventListener("keypress", e => { if (e.key === "Enter") sendChatMessage(); });
}

// ===== HELPERS (mirrors C++ User.h helper methods) =====
function updateDbUser(updatedUser) {
  const idx = db.users.findIndex(u => u.name === updatedUser.name);
  if (idx !== -1) db.users[idx] = updatedUser;
  if (currentUser && currentUser.name === updatedUser.name) currentUser = updatedUser;
  saveUserToDb(updatedUser); // MongoDB update
}

// Check local array first, else fetch
async function getUserAsync(name) {
  let u = db.users.find(u => u.name === name);
  if (!u) {
    try {
      const res = await fetch(`${API_URL}/user/${name}`);
      if (res.ok) u = await res.json();
    } catch(e){}
  }
  return u;
}
function getUser(name) { return db.users.find(u => u.name === name); }

// Mirrors C++ notification enqueue
function notify(targetName, message) {
  const tUser = getUser(targetName);
  if (tUser) {
    tUser.notifications.unshift({ msg: message, date: getCurrentTime() });
    updateDbUser(tUser);
  }
}

function updateBadge() {
  const len = (currentUser.requests || []).length;
  const badge = el("notif-badge");
  if (len > 0) { badge.classList.remove("hidden"); }
  else { badge.classList.add("hidden"); }
}

// ===== POST SYSTEM =====
// Mirrors C++ addPost() — pushPost() uses linked list, newest first
window.removeMedia = function() {
  el("media-upload-input").value = "";
  el("media-preview-container").innerHTML = "";
  el("media-preview-container").classList.add("hidden");
};

async function createPost() {
  const content = el("post-content").value.trim();
  const fileInput = el("media-upload-input");
  const file = fileInput.files[0];

  if (!content && !file) {
    showToast("Please write something or attach media!", "error");
    return;
  }

  // Upload file if exists
  let mediaUrl = null;
  let mediaType = null;
  if (file) {
    el("btn-create-post").disabled = true;
    el("btn-create-post").innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Uploading...';
    try {
      const formData = new FormData();
      formData.append('media', file);
      const res = await fetch(`${API_URL}/upload`, {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      mediaUrl = data.url;
      mediaType = data.type;
    } catch(err) {
      showToast("Media upload failed", "error");
    }
    el("btn-create-post").disabled = false;
    el("btn-create-post").innerHTML = '<i class="fa-solid fa-paper-plane"></i> <span>Share Post</span>';
  }

  const newPost = {
    id: Date.now(),
    author: currentUser.name,
    content,
    mediaUrl,
    mediaType,
    date: getCurrentTime(),
    likes: [],
    comments: []
  };

  currentUser.posts.unshift(newPost); // mirrors pushPost at head
  updateDbUser(currentUser);

  el("post-content").value = "";
  removeMedia();
  showToast("Post shared successfully! ✨", "success");
  switchSection("home-feed");
}

// Mirrors C++ ownFeed() + viewFollowersPost()
function renderFeed(type) {
  const container = el("posts-container");
  container.innerHTML = "";

  let feedPosts = [];

  if (type === "own") {
    feedPosts = currentUser.posts || [];
  } else {
    // Collect posts from self + following (mirrors viewFollowersPost)
    feedPosts = [...(currentUser.posts || [])];
    const following = currentUser.following || [];
    following.forEach(fName => {
      const fUser = getUser(fName);
      if (fUser && fUser.posts) feedPosts = feedPosts.concat(fUser.posts);
    });
    feedPosts.sort((a, b) => b.id - a.id);
  }

  if (feedPosts.length === 0) {
    container.innerHTML = `
      <div class="no-posts">
        <i class="fa-regular fa-newspaper"></i>
        <h3>No Posts Yet</h3>
        <p>Follow people or create your first post to see content here.</p>
      </div>
    `;
    return;
  }

  feedPosts.forEach((post, i) => {
    const isLiked = post.likes && post.likes.includes(currentUser.name);
    const likeCount = (post.likes || []).length;
    const timeAgo = getTimeAgo(post.date);
    const isOwn = post.author === currentUser.name;
    
    let mediaHtml = "";
    if (post.mediaUrl) {
      mediaHtml = `<div class="post-media-content">
        ${post.mediaType === 'video' ? `<video src="${post.mediaUrl}" controls></video>` : `<img src="${post.mediaUrl}" alt="Post media">`}
      </div>`;
    }

    const card = document.createElement('div');
    card.className = 'post-card';
    card.style.animationDelay = `${i * 0.08}s`;
    card.innerHTML = `
      <div class="post-header" onclick="viewProfile('${post.author}')" style="cursor: pointer;">
        <div class="post-avatar">${post.author.charAt(0).toUpperCase()}</div>
        <div class="post-meta">
          <h4>${post.author}</h4>
          <span>${timeAgo}</span>
        </div>
        ${isOwn ? `<button class="delete-post-btn" onclick="event.stopPropagation(); deletePost(${post.id})" title="Delete post"><i class="fa-solid fa-trash-can"></i></button>` : ''}
      </div>
      <div class="post-body">${escapeHtml(post.content)}</div>
      ${mediaHtml}
      <div class="post-actions">
        <button class="action-btn ${isLiked ? 'liked' : ''}" onclick="toggleLike('${post.author}', ${post.id})">
          <i class="fa-${isLiked ? 'solid' : 'regular'} fa-heart"></i>
          ${likeCount > 0 ? likeCount : ''} ${likeCount === 1 ? 'like' : likeCount > 1 ? 'likes' : 'Like'}
        </button>
        <button class="action-btn">
          <i class="fa-regular fa-paper-plane"></i> Share
        </button>
      </div>
    `;
    container.appendChild(card);
  });
}

// ===== DELETE POST SYSTEM =====
window.deletePost = function(postId) {
  if (!confirm('Are you sure you want to delete this post?')) return;

  currentUser.posts = currentUser.posts.filter(p => p.id !== postId);
  updateDbUser(currentUser); // Syncs local cache + currentUser + MongoDB

  showToast('Post deleted successfully! 🗑️', 'success');

  // Always re-render both feed and profile so UI is immediately up-to-date
  const activeTab = document.querySelector('.pill-tabs .pill.active');
  renderFeed(activeTab ? activeTab.getAttribute('data-feed') : 'all');

  // Refresh profile view if it's the active section or has been visited  
  const profileSection = document.getElementById('profile-section');
  if (profileSection && profileSection.classList.contains('active-section')) {
    activeProfileUser = activeProfileUser || currentUser.name;
    renderProfile(activeProfileUser);
  }
};

// Like system
window.toggleLike = function(authorName, postId) {
  const author = getUser(authorName);
  if (!author) return;
  
  const post = author.posts.find(p => p.id === postId);
  if (!post) return;
  
  if (!post.likes) post.likes = [];
  
  const idx = post.likes.indexOf(currentUser.name);
  if (idx === -1) {
    post.likes.push(currentUser.name);
    if (authorName !== currentUser.name) {
      notify(authorName, `${currentUser.name} liked your post`);
    }
  } else {
    post.likes.splice(idx, 1);
  }
  
  updateDbUser(author);
  
  // Re-render current feed tab
  const activeTab = document.querySelector('.pill-tabs .pill.active');
  renderFeed(activeTab ? activeTab.getAttribute('data-feed') : 'all');
};

// ===== SEARCH SYSTEM =====
// Mirrors C++ searchUser() / BST search
function searchUsers() {
  const query = el("search-input").value.trim().toLowerCase();
  const resContainer = el("search-results");
  resContainer.innerHTML = "";
  if (!query) return;

  const results = db.users.filter(u =>
    u.name.toLowerCase().includes(query) && u.name !== currentUser.name
  );

  if (results.length === 0) {
    resContainer.innerHTML = `
      <div class="no-posts">
        <i class="fa-solid fa-magnifying-glass"></i>
        <h3>No Users Found</h3>
        <p>No accounts match "${escapeHtml(query)}"</p>
      </div>
    `;
    return;
  }

  results.forEach((u, i) => {
    const isFollowing = currentUser.following && currentUser.following.includes(u.name);
    const hasRequested = u.requests && u.requests.includes(currentUser.name);

    let btnHtml = "";
    if (isFollowing) {
      btnHtml = `<button class="follow-btn following" disabled>Following</button>`;
    } else if (hasRequested) {
      btnHtml = `<button class="follow-btn requested" disabled><i class="fa-solid fa-clock"></i> Requested</button>`;
    } else {
      btnHtml = `<button class="follow-btn can-follow" onclick="sendFollowRequest('${u.name}')"><i class="fa-solid fa-plus"></i> Follow</button>`;
    }

    const card = document.createElement('div');
    card.className = 'user-card';
    card.style.animationDelay = `${i * 0.08}s`;
    card.innerHTML = `
      <div class="user-card-info" onclick="viewProfile('${u.name}')" style="cursor: pointer;">
        <div class="avatar-sm gradient-avatar">${u.name.charAt(0).toUpperCase()}</div>
        <div>
          <h4>${u.name}</h4>
          <span class="city-text"><i class="fa-solid fa-location-dot"></i> ${u.city}</span>
        </div>
      </div>
      ${btnHtml}
    `;
    resContainer.appendChild(card);
  });
}

window.viewProfile = function(name) {
  activeProfileUser = name;
  switchSection("profile-section");
};

// Mirrors C++ sendRequest()
window.sendFollowRequest = function(targetName) {
  const targetUser = getUser(targetName);
  if (!targetUser) return;

  // Mirrors C++ checkDestUserRequestList — prevent duplicate requests
  if (!targetUser.requests) targetUser.requests = [];
  if (targetUser.requests.includes(currentUser.name)) {
    showToast("You already sent a request!", "info");
    return;
  }

  // Can't follow yourself (mirrors C++ self-check)
  if (targetName === currentUser.name) {
    showToast("You can't follow yourself!", "error");
    return;
  }

  targetUser.requests.unshift(currentUser.name); // mirrors enqueue
  updateDbUser(targetUser);
  notify(targetName, `${currentUser.name} sent you a follow request`);
  showToast(`Follow request sent to ${targetName}! 🚀`, "success");
  searchUsers();
};

// ===== ACTIVITY (Requests & Notifications) =====
// Mirrors C++ viewRequest() + viewNotifications()
function renderNotifications() {
  updateBadge();
  const reqContainer = el("follow-requests-list");
  const notifContainer = el("notifications-list");

  // Render Requests (mirrors C++ Queue traversal)
  reqContainer.innerHTML = "";
  if (!currentUser.requests || currentUser.requests.length === 0) {
    reqContainer.innerHTML = `
      <div class="empty-list">
        <i class="fa-regular fa-face-smile"></i>
        <p>No follow requests</p>
      </div>
    `;
  } else {
    currentUser.requests.forEach(reqSender => {
      reqContainer.innerHTML += `
        <div class="request-item">
          <div class="request-info">
            <div class="avatar-sm gradient-avatar">${reqSender.charAt(0).toUpperCase()}</div>
            <span><strong>${reqSender}</strong> wants to follow you</span>
          </div>
          <div class="request-actions">
            <button class="req-btn accept" onclick="handleRequest('${reqSender}', true)">Accept</button>
            <button class="req-btn reject" onclick="handleRequest('${reqSender}', false)">Reject</button>
          </div>
        </div>
      `;
    });
  }

  // Render Notifications (mirrors C++ Queue traversal)
  notifContainer.innerHTML = "";
  if (!currentUser.notifications || currentUser.notifications.length === 0) {
    notifContainer.innerHTML = `
      <div class="empty-list">
        <i class="fa-regular fa-bell"></i>
        <p>No notifications yet</p>
      </div>
    `;
  } else {
    currentUser.notifications.forEach(n => {
      const timeAgo = getTimeAgo(n.date);
      notifContainer.innerHTML += `
        <div class="notif-item">
          <div class="notif-icon"><i class="fa-solid fa-bell"></i></div>
          <div>
            <div class="notif-text">${n.msg}</div>
            <div class="notif-time">${timeAgo}</div>
          </div>
        </div>
      `;
    });
  }
}

// Mirrors C++ acceptRequest() and rejectRequest()
window.handleRequest = function(senderName, accept) {
  // Mirrors dequeue — remove from requests
  currentUser.requests = currentUser.requests.filter(r => r !== senderName);

  if (accept) {
    // Mirrors C++ acceptRequest: push to follwers vector
    if (!currentUser.followers) currentUser.followers = [];
    currentUser.followers.push(senderName);

    // Mutual: add to sender's following
    const sender = getUser(senderName);
    if (sender) {
      if (!sender.following) sender.following = [];
      sender.following.push(currentUser.name);
      updateDbUser(sender);
      notify(senderName, `${currentUser.name} accepted your follow request! 🎉`);
    }
    showToast(`You accepted ${senderName}'s request! 🤝`, "success");
  } else {
    // Mirrors C++ rejectRequest
    notify(senderName, `${currentUser.name} declined your follow request`);
    showToast(`Request from ${senderName} declined`, "info");
  }

  updateDbUser(currentUser);
  renderNotifications();
};

// ===== MESSAGES SYSTEM =====
// Mirrors C++ MessageSection (Stack of chat boxes with Queue messages)
let activeChatPartner = null;

function renderChatLayout() {
  const followersContainer = el("followers-list-chat");
  followersContainer.innerHTML = "";
  activeChatPartner = null;

  el("active-chat-header").classList.add("hidden");
  el("chat-input-area").classList.add("hidden");
  el("chat-messages").innerHTML = `
    <div class="empty-chat">
      <div class="empty-chat-icon"><i class="fa-regular fa-paper-plane"></i></div>
      <h3>Your Messages</h3>
      <p>Select a follower to start chatting</p>
    </div>
  `;

  // Mirrors C++ showFollowers()
  const followers = currentUser.followers || [];
  if (followers.length === 0) {
    followersContainer.innerHTML = `
      <div class="empty-list">
        <i class="fa-regular fa-comments"></i>
        <p>No followers to chat with</p>
      </div>
    `;
    return;
  }

  followers.forEach(fName => {
    const fUser = getUser(fName);
    const lastLogin = fUser ? getTimeAgo(fUser.lastLogin) : '';
    followersContainer.innerHTML += `
      <div class="chat-contact" onclick="openChat('${fName}')" data-contact="${fName}">
        <div class="avatar-sm gradient-avatar">${fName.charAt(0).toUpperCase()}</div>
        <div>
          <h4>${fName}</h4>
          <span class="last-seen">${lastLogin ? 'Active ' + lastLogin : ''}</span>
        </div>
      </div>
    `;
  });
}

// Mirrors C++ chat box opening
window.openChat = function(partnerName) {
  activeChatPartner = partnerName;
  
  // Highlight active contact
  document.querySelectorAll('.chat-contact').forEach(c => c.classList.remove('active-contact'));
  const activeContact = document.querySelector(`.chat-contact[data-contact="${partnerName}"]`);
  if (activeContact) activeContact.classList.add('active-contact');

  el("active-chat-header").classList.remove("hidden");
  el("chat-partner-name").textContent = partnerName;
  el("chat-avatar-letter").textContent = partnerName.charAt(0).toUpperCase();
  el("chat-input-area").classList.remove("hidden");
  el("chat-input").focus();
  renderMessages();
};

function renderMessages() {
  if (!activeChatPartner) return;
  const msgContainer = el("chat-messages");
  msgContainer.innerHTML = "";

  if (!currentUser.chats) currentUser.chats = {};
  const history = currentUser.chats[activeChatPartner] || [];

  if (history.length === 0) {
    msgContainer.innerHTML = `
      <div class="empty-chat">
        <div class="empty-chat-icon"><i class="fa-regular fa-comment-dots"></i></div>
        <h3>Start a Conversation</h3>
        <p>Say hi to ${activeChatPartner}!</p>
      </div>
    `;
    return;
  }

  // Mirrors C++ printSpecificChat — display messages in order
  history.forEach(m => {
    const isMine = m.sender === currentUser.name;
    const bubble = document.createElement('div');
    bubble.className = `msg-bubble ${isMine ? 'msg-sent' : 'msg-received'}`;
    bubble.innerHTML = `
      ${escapeHtml(m.text)}
      <div class="msg-time">${formatTime(m.date)}</div>
    `;
    msgContainer.appendChild(bubble);
  });

  msgContainer.scrollTop = msgContainer.scrollHeight;
}

// Mirrors C++ sendText() — enqueue message to both sides
function sendChatMessage() {
  if (!activeChatPartner) return;
  const inEl = el("chat-input");
  const text = inEl.value.trim();
  if (!text) return;

  const msgObj = { text, sender: currentUser.name, date: getCurrentTime() };

  // My side (mirrors C++ user_profiles[currentUser].chats.sendMessage)
  if (!currentUser.chats) currentUser.chats = {};
  if (!currentUser.chats[activeChatPartner]) currentUser.chats[activeChatPartner] = [];
  currentUser.chats[activeChatPartner].push(msgObj);
  updateDbUser(currentUser);

  // Partner side (mirrors C++ user_profiles[receiverIndex].chats.sendMessage)
  const targetUser = getUser(activeChatPartner);
  if (targetUser) {
    if (!targetUser.chats) targetUser.chats = {};
    if (!targetUser.chats[currentUser.name]) targetUser.chats[currentUser.name] = [];
    targetUser.chats[currentUser.name].push(msgObj);
    updateDbUser(targetUser);
    notify(activeChatPartner, `New message from ${currentUser.name} 💬`);
  }

  inEl.value = "";
  renderMessages();
}

// ===== PROFILE =====
// Mirrors C++ follwerList(), ownFeed(), profile stats
async function renderProfile(username) {
  // First try local cache, then fetch from API to ensure we get the correct user's data
  let profileUser = getUser(username);
  if (!profileUser) {
    profileUser = await getUserAsync(username);
  }
  // Final fallback to currentUser only if we are viewing our own profile
  if (!profileUser) {
    if (username === currentUser.name) {
      profileUser = currentUser;
    } else {
      showToast('User not found', 'error');
      return;
    }
  }
  
  // Store fetched profile user so renderProfileContent can access it
  activeProfileUserData = profileUser;
  
  el("profile-username").textContent = profileUser.name;
  el("profile-city").innerHTML = `<i class="fa-solid fa-location-dot"></i> ${profileUser.city}`;
  el("profile-avatar-letter").textContent = profileUser.name.charAt(0).toUpperCase();

  el("stat-posts").textContent = (profileUser.posts || []).length;
  el("stat-followers").textContent = (profileUser.followers || []).length;
  el("stat-following").textContent = (profileUser.following || []).length;
  
  // Set up Follow/Edit Profile button state
  const btnContainer = el("profile-action-btns");
  btnContainer.innerHTML = "";
  if (profileUser.name === currentUser.name) {
    btnContainer.innerHTML = `<button class="btn-secondary profile-action"><i class="fa-regular fa-pen-to-square"></i> Edit Profile</button>`;
  } else {
    // Other person's profile
    const isFollowing = currentUser.following && currentUser.following.includes(profileUser.name);
    const hasRequested = profileUser.requests && profileUser.requests.includes(currentUser.name);
    if (isFollowing) {
      btnContainer.innerHTML = `<button class="btn-secondary profile-action" disabled>Following</button>`;
    } else if (hasRequested) {
      btnContainer.innerHTML = `<button class="btn-secondary profile-action" disabled><i class="fa-solid fa-clock"></i> Requested</button>`;
    } else {
      btnContainer.innerHTML = `<button class="btn-primary profile-action" onclick="sendFollowRequest('${profileUser.name}')"><i class="fa-solid fa-user-plus"></i> Follow</button>`;
    }
  }

  // Animate stat numbers
  animateCounters();

  renderProfileContent("posts", profileUser);
}

function renderProfileContent(tab, profileUser) {
  // Use the stored profile user data if not passed directly
  if (!profileUser) {
    profileUser = activeProfileUserData || currentUser;
  }
  
  const container = el("profile-content-area");
  container.innerHTML = "";

  if (tab === "posts") {
    const posts = profileUser.posts || [];
    if (posts.length === 0) {
      container.innerHTML = `
        <div class="no-posts">
          <i class="fa-solid fa-camera"></i>
          <h3>No Posts Yet</h3>
          <p>${profileUser.name === currentUser.name ? 'Share your first moment with the world!' : 'This user hasn\'t posted anything yet.'}</p>
        </div>
      `;
      return;
    }
    // Mirrors C++ displayPost() — traverse linked list
    posts.forEach((post, i) => {
      const timeAgo = getTimeAgo(post.date);
      const isLiked = post.likes && post.likes.includes(currentUser.name);
      const likeCount = (post.likes || []).length;
      const isOwn = post.author === currentUser.name;
      
      let mediaHtml = "";
      if (post.mediaUrl) {
        mediaHtml = `<div class="post-media-content">
          ${post.mediaType === 'video' ? `<video src="${post.mediaUrl}" controls></video>` : `<img src="${post.mediaUrl}" alt="Post media">`}
        </div>`;
      }

      const card = document.createElement('div');
      card.className = 'post-card';
      card.style.animationDelay = `${i * 0.08}s`;
      card.innerHTML = `
        <div class="post-header">
          <div class="post-avatar">${profileUser.name.charAt(0).toUpperCase()}</div>
          <div class="post-meta">
            <h4>${profileUser.name}</h4>
            <span>${timeAgo}</span>
          </div>
          ${isOwn ? `<button class="delete-post-btn" onclick="event.stopPropagation(); deletePost(${post.id})" title="Delete post"><i class="fa-solid fa-trash-can"></i></button>` : ''}
        </div>
        <div class="post-body">${escapeHtml(post.content)}</div>
        ${mediaHtml}
        <div class="post-actions">
          <button class="action-btn ${isLiked ? 'liked' : ''}" onclick="toggleLike('${post.author}', ${post.id})">
            <i class="fa-${isLiked ? 'solid' : 'regular'} fa-heart"></i>
            ${likeCount > 0 ? likeCount : ''} ${likeCount === 1 ? 'like' : likeCount > 1 ? 'likes' : 'Like'}
          </button>
          <button class="action-btn">
            <i class="fa-regular fa-paper-plane"></i> Share
          </button>
        </div>
      `;
      container.appendChild(card);
    });
  } else if (tab === "followers") {
    // Mirrors C++ follwerList() loop
    const followers = profileUser.followers || [];
    if (followers.length === 0) {
      container.innerHTML = `
        <div class="no-posts">
          <i class="fa-solid fa-users"></i>
          <h3>No Followers Yet</h3>
          <p>${profileUser.name === currentUser.name ? 'Your followers will appear here' : 'This user has no followers yet.'}</p>
        </div>
      `;
      return;
    }
    followers.forEach((f, i) => {
      const fUser = getUser(f);
      const lastLogin = fUser ? fUser.lastLogin || 'Never' : 'Unknown';
      const timeAgo = getTimeAgo(lastLogin);
      
      const card = document.createElement('div');
      card.className = 'user-card';
      card.style.animationDelay = `${i * 0.08}s`;
      card.innerHTML = `
        <div class="user-card-info">
          <div class="avatar-sm gradient-avatar">${f.charAt(0).toUpperCase()}</div>
          <div>
            <h4>${f}</h4>
            <span class="city-text">${fUser ? fUser.city : ''} · Active ${timeAgo}</span>
          </div>
        </div>
      `;
      container.appendChild(card);
    });
  }
}


// ===== UTILITY HELPERS =====
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function getTimeAgo(dateStr) {
  if (!dateStr) return '';
  
  // Parse our custom format "YYYY-MM-DD HH:MM:SS AM/PM"
  const parts = dateStr.match(/(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2}) (AM|PM)/);
  if (!parts) return dateStr;
  
  let [, year, month, day, hours, minutes, seconds, ampm] = parts;
  hours = parseInt(hours);
  if (ampm === 'PM' && hours !== 12) hours += 12;
  if (ampm === 'AM' && hours === 12) hours = 0;
  
  const postDate = new Date(year, month - 1, day, hours, minutes, seconds);
  const now = new Date();
  const diffMs = now - postDate;
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHr = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHr / 24);

  if (diffSec < 30) return 'just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) return `${diffHr}h ago`;
  if (diffDay < 7) return `${diffDay}d ago`;
  if (diffDay < 30) return `${Math.floor(diffDay/7)}w ago`;
  return dateStr.substring(0, 10);
}

function formatTime(dateStr) {
  if (!dateStr) return '';
  const parts = dateStr.match(/(\d{2}):(\d{2}):(\d{2}) (AM|PM)/);
  if (!parts) return '';
  return `${parts[1]}:${parts[2]} ${parts[4]}`;
}

function animateCounters() {
  document.querySelectorAll('.stat-value').forEach(el => {
    const target = parseInt(el.textContent) || 0;
    if (target === 0) return;
    
    let current = 0;
    const increment = Math.max(1, Math.floor(target / 20));
    const timer = setInterval(() => {
      current += increment;
      if (current >= target) {
        current = target;
        clearInterval(timer);
      }
      el.textContent = current;
    }, 30);
  });
}
