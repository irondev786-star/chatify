const express = require("express")
const router = express.Router()
const authenticate_user = require("../middleweres/authenticate_user")
const db = require("../database")
router.get("/", authenticate_user, async (req, res) => {
    id = req.user.id
    try {
        let [rows] = await db.query("select message,written_by from chat")
        res.json(rows)
    } catch (error) {
        res.send(error)
    }


})

module.exports = router