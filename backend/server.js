const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
app.use(cors());
// Set limits for video JSON parsing if converting to base64, but using multer is better.
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Setup uploads folder
if (!fs.existsSync('uploads')) {
  fs.mkdirSync('uploads');
}
app.use('/uploads', express.static('uploads'));

const storage = multer.diskStorage({
  destination: 'uploads/',
  filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname))
});
const upload = multer({ storage });
app.use(express.json());

// MongoDB Connection
mongoose.connect('mongodb://127.0.0.1:27017/mini_insta')
  .then(() => console.log('MongoDB is connected!'))
  .catch(err => console.error('MongoDB connection error:', err));

// Schema mimicking the C++ Vertex / User structure
const UserSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  city: { type: String, required: true },
  followers: [String],
  following: [String],
  requests: [String], // Array (mirrors queue)
  notifications: [{ msg: String, date: String }],
  lastLogin: String,
  
  // Embedded Posts (mirrors linked list)
  posts: [{
    id: Number,
    author: String,
    content: String,
    date: String,
    mediaUrl: String,
    mediaType: String,
    likes: [String],
    comments: [mongoose.Schema.Types.Mixed]
  }],
  
  // Chats (mirrors stack/queue)
  chats: { type: Map, of: [{
    text: String,
    sender: String,
    date: String
  }]}
});

const User = mongoose.model('User', UserSchema);

// ---- AUTH ROUTES ----
app.post('/api/signup', async (req, res) => {
  try {
    const { name, password, city } = req.body;
    
    // Check if user exists (case-insensitive)
    const existing = await User.findOne({ name: { $regex: new RegExp(`^${name}$`, 'i') } });
    if (existing) {
      return res.status(400).json({ error: 'This name is already taken!' });
    }

    const newUser = new User({
      name,
      password,
      city,
      followers: [],
      following: [],
      requests: [],
      notifications: [],
      posts: [],
      chats: {},
      lastLogin: new Date().toLocaleString()
    });

    await newUser.save();
    res.json({ message: 'Signup successful!' });
  } catch (error) {
    console.error('Signup error:', error);
    res.status(500).json({ error: 'Server error during signup: ' + (error.message || error) });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { name, password } = req.body;
    const user = await User.findOne({ name: { $regex: new RegExp(`^${name}$`, 'i') }, password });
    
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials or user not found' });
    }

    user.lastLogin = new Date().toLocaleString();
    await user.save();
    
    res.json(user);
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Server error during login: ' + (error.message || error) });
  }
});

app.get('/api/user/:name', async (req, res) => {
  try {
    const user = await User.findOne({ name: req.params.name });
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(user);
  } catch (error) {
    res.status(500).json({ error: 'Server error finding user' });
  }
});

// ---- CORE ROUTES ----
// File Upload Route
app.post('/api/upload', upload.single('media'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  const isVideo = req.file.mimetype.startsWith('video');
  res.json({ 
    url: `http://localhost:3000/uploads/${req.file.filename}`, 
    type: isVideo ? 'video' : 'image' 
  });
});

// Update User (used heavily by app.js to sync state)
app.put('/api/user/:name', async (req, res) => {
  try {
    const updatedUser = await User.findOneAndUpdate(
      { name: req.params.name }, 
      req.body, 
      { new: true }
    );
    res.json(updatedUser);
  } catch (error) {
    res.status(500).json({ error: 'Server error updating user' });
  }
});

// Search functionality (mirrors BST)
app.get('/api/search', async (req, res) => {
  try {
    const { q, current } = req.query;
    if (q === undefined) return res.json([]);
    
    let query = {};
    if (q) {
      query.name = { $regex: new RegExp(q, 'i') };
      if (current) {
        query.name.$ne = current; // Don't show current user
      }
    }
    const users = await User.find(query);
    res.json(users);
  } catch (error) {
    res.status(500).json({ error: 'Search failed' });
  }
});

// Get combined feed (mirrors viewFollowersPost())
app.post('/api/feed', async (req, res) => {
  try {
    const { currentUser, following } = req.body;
    const feedUsers = [currentUser, ...following];
    
    // Find all users in the feed map
    const users = await User.find({ name: { $in: feedUsers } }).select('posts');
    
    // Extract and combine all posts
    let allPosts = [];
    users.forEach(u => {
      if (u.posts) {
        allPosts = allPosts.concat(u.posts);
      }
    });
    
    // Sort logic (newest first)
    allPosts.sort((a, b) => b.id - a.id);
    res.json(allPosts);
  } catch (error) {
    res.status(500).json({ error: 'Failed to generate feed' });
  }
});

// Start listening
const PORT = 3000;
app.listen(PORT, () => console.log(`Backend server running on port ${PORT}`));
