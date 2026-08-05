const express = require("express");
const router = express.Router();
const { check, validationResult } = require("express-validator");
const nodemailer = require("nodemailer");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const db = require("../database");
require("dotenv").config()

const otpStore = {};

const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: process.env.users,
        pass: process.env.pass
    }
});

// =======================
// SEND OTP
// =======================

router.post(
    "/send-otp",
    [
        check("firstName").notEmpty().withMessage("First name is required"),
        check("lastName").notEmpty().withMessage("Last name is required"),
        check("email").isEmail().withMessage("Please enter a valid email"),
        check("password")
            .isLength({ min: 6 })
            .withMessage("Password must be at least 6 characters")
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
            let [rows] =await db.query("select * from users where email= ?",[email])
            console.log(rows)
            if(rows.length>0){
                return res.status(400).json({
                    success:false,
                    errors:[{msg:"Email Already exists"}]
                })
            }

           

            const otp = Math.floor(100000 + Math.random() * 900000);

            otpStore[email] = {
                firstName,
                lastName,
                password,
                otp,
                expires: Date.now() + 5 * 60 * 1000 // 5 minutes
            };

            await transporter.sendMail({
                from: process.env.users,
                to: email,
                subject: "OTP Verification",
                text: `Dear ${firstName} ${lastName},

Your OTP is: ${otp}

This OTP will expire in 5 minutes.`
            });

            return res.json({
                success: true,
                message: "OTP sent successfully."
            });

        } catch (err) {
            console.error(err);

            return res.status(500).json({
                success: false,
                errors: [{ msg: err.message }]
            });
        }
    }
);

// =======================
// VERIFY OTP
// =======================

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
                errors: [{ msg: "OTP has expired. Please request another one." }]
            });
        }

        if (otpStore[email].otp !== Number(otp)) {
            return res.status(400).json({
                success: false,
                errors: [{ msg: "Invalid OTP." }]
            });
        }

        const user = otpStore[email];

        // Remove OTP so it can't be reused
        delete otpStore[email];

        // Hash password
        const salt = await bcrypt.genSalt(10);
        const hash = await bcrypt.hash(user.password, salt);

        // Insert user
        const [result] = await db.execute(
            "INSERT INTO users(first_name, last_name, email, password) VALUES (?, ?, ?, ?)",
            [
                user.firstName,
                user.lastName,
                email,
                hash
            ]
        );

        // Create JWT
        const token = jwt.sign(
            {
                id: result.insertId
            },
            "YOUR_SECRET_KEY",
            {
                expiresIn: "1h"
            }
        );

        // Send cookie
        res.cookie("token", token, {
            httpOnly: true,
            maxAge: 60 * 60 * 1000,
            sameSite: "lax"
        });

        return res.status(201).json({
            success: true,
            message: "User registered successfully.",
            token
        });

    } catch (err) {

        console.error(err);

        return res.status(500).json({
            success: false,
            errors: [{ msg: err.message }]
        });
    }
});

module.exports = router;