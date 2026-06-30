const jwt = require("jsonwebtoken");
const env = require("../config/env");

const authRequired = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || "";
    const [scheme, token] = authHeader.split(" ");

    if (scheme !== "Bearer" || !token) {
      return res.status(401).json({ error: "Token requerido" });
    }

    const payload = jwt.verify(token, env.JWT_SECRET);
    req.user = {
      id: payload.id,
      email: payload.email,
      nombre: payload.nombre,
    };
    next();
  } catch (error) {
    return res.status(401).json({ error: "Token invalido" });
  }
};

module.exports = authRequired;
