const jwt = require("jsonwebtoken");

function auth(req, res, next) {

    const token = req.cookies.token;

    if (!token) {
        return res.redirect("/");
    }

    try {

        const decoded = jwt.verify(token, "YOUR_SECRET_KEY");

        req.user = {
            id: decoded.id
        };

        next();

    } catch (err) {

        return res.redirect("/");

    }

}

module.exports = auth;