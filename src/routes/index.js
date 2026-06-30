const express = require("express");
const { register, login } = require("../controllers/authController");
const { getHealth } = require("../controllers/healthController");
const authRequired = require("../middlewares/auth");
const {
  getSongs,
  getSongById,
  createSong,
  updateSong,
  deleteSong,
} = require("../controllers/songsController");
const {
  addFavorite,
  removeFavorite,
  getFavorites,
} = require("../controllers/favoritesController");

const router = express.Router();

router.get("/health", getHealth);

router.post("/auth/register", register);
router.post("/auth/login", login);

router.get("/songs", getSongs);
router.post("/songs", createSong);
router.get("/songs/:id", getSongById);
router.put("/songs/:id", updateSong);
router.delete("/songs/:id", deleteSong);

router.get("/favorites", authRequired, getFavorites);
router.post("/favorites/:id", authRequired, addFavorite);
router.delete("/favorites/:id", authRequired, removeFavorite);

module.exports = router;
