const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const env = require("../config/env");
const prisma = require("../prisma/prismaClient");

const getUserColumns = async () => {
  const rows = await prisma.$queryRaw`
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'User'
  `;

  return new Set(rows.map((row) => row.column_name));
};

const pickColumn = (columns, candidates) =>
  candidates.find((column) => columns.has(column));

const quoteIdentifier = (identifier) => `"${identifier.replace(/"/g, '""')}"`;

const signToken = (user) =>
  jwt.sign(user, env.JWT_SECRET, {
    expiresIn: "7d",
  });

const findUserByEmail = async (email) => {
  const rows = await prisma.$queryRaw`
    SELECT *
    FROM "User"
    WHERE email = ${email}
    LIMIT 1
  `;

  return rows[0] || null;
};

const createUser = async ({ email, nombre, passwordHash, columns }) => {
  const idColumn = columns.has("id") ? "id" : null;
  const nameColumn = pickColumn(columns, ["nombre", "name", "username"]);
  const passwordColumn = pickColumn(columns, [
    "passwordHash",
    "password_hash",
    "password",
    "contrasena",
  ]);

  if (!passwordColumn) {
    throw new Error("La tabla User no tiene columna de contrasena compatible");
  }

  const insertColumns = ["email", passwordColumn];
  const values = [email, passwordHash];

  if (idColumn) {
    insertColumns.unshift(idColumn);
    values.unshift(crypto.randomUUID());
  }

  if (nameColumn) {
    insertColumns.push(nameColumn);
    values.push(nombre);
  }

  if (columns.has("createdAt")) {
    insertColumns.push("createdAt");
    values.push(new Date());
  }

  if (columns.has("updatedAt")) {
    insertColumns.push("updatedAt");
    values.push(new Date());
  }

  const placeholders = values.map((_, index) => `$${index + 1}`).join(", ");
  const columnList = insertColumns.map(quoteIdentifier).join(", ");
  const returning = columns.has("id") ? '"id", "email"' : '"email"';
  const rows = await prisma.$queryRawUnsafe(
    `INSERT INTO "User" (${columnList}) VALUES (${placeholders}) RETURNING ${returning}`,
    ...values,
  );

  return rows[0];
};

const sanitizeUser = ({ id, email, nombre }) => ({
  id,
  email,
  nombre,
});

const register = async (req, res, next) => {
  try {
    const { email, nombre, contrasena, password } = req.body;
    const plainPassword = contrasena || password;

    if (!email || !nombre || !plainPassword) {
      return res
        .status(400)
        .json({ error: "Email, nombre y contrasena son requeridos" });
    }

    const existingUser = await findUserByEmail(email);

    if (existingUser) {
      return res.status(409).json({ error: "El email ya esta registrado" });
    }

    const columns = await getUserColumns();
    const passwordHash = await bcrypt.hash(plainPassword, 10);
    const createdUser = await createUser({
      email,
      nombre,
      passwordHash,
      columns,
    });
    const user = {
      id: createdUser.id || email,
      email,
      nombre,
    };

    res.status(201).json({
      status: "ok",
      data: {
        user: sanitizeUser(user),
        token: signToken(user),
      },
    });
  } catch (error) {
    next(error);
  }
};

const login = async (req, res, next) => {
  try {
    const { email, contrasena, password } = req.body;
    const plainPassword = contrasena || password;

    if (!email || !plainPassword) {
      return res
        .status(400)
        .json({ error: "Email y contrasena son requeridos" });
    }

    const userRecord = await findUserByEmail(email);

    if (!userRecord) {
      return res.status(401).json({ error: "Credenciales invalidas" });
    }

    const columns = await getUserColumns();
    const passwordColumn = pickColumn(columns, [
      "passwordHash",
      "password_hash",
      "password",
      "contrasena",
    ]);
    const validPassword =
      passwordColumn && (await bcrypt.compare(plainPassword, userRecord[passwordColumn]));

    if (!validPassword) {
      return res.status(401).json({ error: "Credenciales invalidas" });
    }

    const nameColumn = pickColumn(columns, ["nombre", "name", "username"]);
    const user = {
      id: userRecord.id || email,
      email,
      nombre: nameColumn ? userRecord[nameColumn] : "",
    };

    res.status(200).json({
      status: "ok",
      data: {
        user: sanitizeUser(user),
        token: signToken(user),
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  register,
  login,
};
