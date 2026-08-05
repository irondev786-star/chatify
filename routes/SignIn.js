const express = require("express");
const router = express.Router();
const { check, validationResult } = require("express-validator");
const nodemailer = require("nodemailer");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const db = require("../database");
require("dotenv").config();

const otpStore = {};

if (
    !process.env.users ||
    !process.env.pass ||
    !process.env.JWT_SECRET
) {
    console.error("❌ Missing required environment variables.");
}

const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: {
        user: process.env.users,
        pass: process.env.pass
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 10000
});

transporter.verify(function (error) {
    if (error) {
        console.error("❌ Mail transporter error:", error);
    } else {
        console.log("✅ Mail transporter is ready.");
    }
});

router.post(
    "/send-otp",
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
            console.log("========== SEND OTP ==========");
            console.log("Body:", req.body);

            const errors = validationResult(req);

            if (!errors.isEmpty()) {
                console.log("Validation failed");
                return res.status(400).json({
                    success: false,
                    errors: errors.array()
                });
            }

            const { firstName, lastName, email, password } = req.body;

            console.log("Checking database...");

            const [rows] = await db.query(
                "SELECT * FROM users WHERE email=?",
                [email]
            );

            console.log("Database connected.");

            if (rows.length > 0) {
                return res.status(400).json({
                    success: false,
                    errors: [{ msg: "Email already exists." }]
                });
            }

            const otp = Math.floor(100000 + Math.random() * 900000);

            otpStore[email] = {
                firstName,
                lastName,
                password,
                otp,
                expires: Date.now() + 5 * 60 * 1000
            };

            console.log("Sending email...");

            const info = await transporter.sendMail({
                from: `"Chatify" <${process.env.users}>`,
                to: email,
                subject: "OTP Verification",
                text: `Your OTP is ${otp}`
            });

            console.log("Email sent:", info.messageId);

            return res.json({
                success: true,
                message: "OTP sent successfully."
            });

        } catch (err) {
            console.error("SEND OTP ERROR:");
            console.error(err);

            return res.status(500).json({
                success: false,
                error: err.message,
                stack: err.stack
            });
        }
    }
);

router.post("/verify-otp", async (req, res) => {
    try {
        const { email, otp } = req.body;

        if (!otpStore[email]) {
            return res.status(400).json({
                success: false,
                errors: [{ msg: "No OTP found for this email." }]
            });
        }

        if (otpStore[email].expires < Date.now()) {
            delete otpStore[email];

            return res.status(400).json({
                success: false,
                errors: [{ msg: "OTP has expired." }]
            });
        }

        if (otpStore[email].otp !== Number(otp)) {
            return res.status(400).json({
                success: false,
                errors: [{ msg: "Invalid OTP." }]
            });
        }

        const user = otpStore[email];

        delete otpStore[email];

        const salt = await bcrypt.genSalt(10);
        const hash = await bcrypt.hash(user.password, salt);

        const [result] = await db.execute(
            "INSERT INTO users(first_name,last_name,email,password) VALUES(?,?,?,?)",
            [
                user.firstName,
                user.lastName,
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
                process.env.NODE_ENV === "production" ? "none" : "lax",
            maxAge: 60 * 60 * 1000
        });

        return res.status(201).json({
            success: true,
            message: "User registered successfully.",
            token
        });
    } catch (err) {
        console.error("VERIFY OTP ERROR:", err);

        return res.status(500).json({
            success: false,
            errors: [{ msg: err.message }]
        });
    }
});

module.exports = router;