const AuthService = require('../services/auth.service');

class AuthController {
  async googleCallback(req, res) {
    try {
      const token = await AuthService.generateToken(req.user);
      // Redirect back to frontend portal with token
      res.redirect(`${process.env.CLIENT_URL}/login?token=${token}`);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
}

module.exports = new AuthController();