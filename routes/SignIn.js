const express = require("express");
const router = express.Router();
const { check, validationResult } = require("express-validator");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const db = require("../database");

require("dotenv").config();

router.post(
    "/",
    [
        check("firstName", "First name is required").notEmpty(),
        check("lastName", "Last name is required").notEmpty(),
        check("email", "Please enter a valid email").isEmail(),
        check("password", "Password must be at least 6 characters").isLength({
            min: 6
        })
    ],
    async (req, res) => {
        try {

            const errors = validationResult(req);

            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    errors: errors.array()
                });
            }

            const { firstName, lastName, email, password } = req.body;

            const [rows] = await db.query(
                "SELECT * FROM users WHERE email=?",
                [email]
            );

            if (rows.length > 0) {
                return res.status(400).json({
                    success: false,
                    errors: [
                        {
                            msg: "Email already exists."
                        }
                    ]
                });
            }

            const salt = await bcrypt.genSalt(10);
            const hash = await bcrypt.hash(password, salt);

            const [result] = await db.execute(
                "INSERT INTO users(first_name,last_name,email,password) VALUES(?,?,?,?)",
                [
                    firstName,
                    lastName,
                    email,
                    hash
                ]
            );

            const token = jwt.sign(
                {
                    id: result.insertId
                },
                process.env.JWT_SECRET,
                {
                    expiresIn: "1h"
                }
            );

            res.cookie("token", token, {
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                sameSite:
                    process.env.NODE_ENV === "production"
                        ? "none"
                        : "lax",
                maxAge: 60 * 60 * 1000
            });

            return res.status(201).json({
                success: true,
                message: "Account created successfully.",
                token
            });

        } catch (err) {

            console.error(err);

            return res.status(500).json({
                success: false,
                errors: [
                    {
                        msg: err.message
                    }
                ]
            });

        }
    }
);

module.exports = router;