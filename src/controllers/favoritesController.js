const prisma = require("../prisma/prismaClient");

const addFavorite = async (req, res, next) => {
  try {
    const songId = parseInt(req.params.id);
    const userId = req.user.id;

    const song = await prisma.song.findUnique({
      where: { id: songId },
    });

    if (!song) {
      return res.status(404).json({ error: "Cancion no encontrada" });
    }

    const existingFavorite = await prisma.favoriteSong.findUnique({
      where: {
        userId_songId: {
          userId,
          songId,
        },
      },
    });

    if (existingFavorite) {
      return res.status(409).json({
        error: "Datos invalidos",
        details: [
          { field: "songId", message: "Esta cancion ya esta en favoritos" },
        ],
      });
    }

    const favorite = await prisma.favoriteSong.create({
      data: { userId, songId },
      include: { song: true },
    });

    res.status(201).json({
      status: "ok",
      data: favorite,
    });
  } catch (error) {
    next(error);
  }
};

const removeFavorite = async (req, res, next) => {
  try {
    const songId = parseInt(req.params.id);
    const userId = req.user.id;

    const favorite = await prisma.favoriteSong.findUnique({
      where: {
        userId_songId: {
          userId,
          songId,
        },
      },
    });

    if (!favorite) {
      return res.status(404).json({ error: "Favorito no encontrado" });
    }

    await prisma.favoriteSong.delete({
      where: {
        userId_songId: {
          userId,
          songId,
        },
      },
    });

    res.status(200).json({
      status: "ok",
      message: "Favorito eliminado",
    });
  } catch (error) {
    next(error);
  }
};

const getFavorites = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const pageSize = 20;
    const skip = (page - 1) * pageSize;

    const total = await prisma.favoriteSong.count({
      where: { userId },
    });
    const favorites = await prisma.favoriteSong.findMany({
      where: { userId },
      skip,
      take: pageSize,
      include: { song: true },
      orderBy: { createdAt: "desc" },
    });

    res.status(200).json({
      status: "ok",
      data: favorites,
      pagination: {
        page,
        pageSize,
        total,
        hasMore: skip + pageSize < total,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  addFavorite,
  removeFavorite,
  getFavorites,
};
