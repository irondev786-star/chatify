const express=require("express")
const router=express.Router()
const {check,validationResult}=require("express-validator")
const db=require("../database")
const bcrypt = require("bcrypt")
const jwt=require("jsonwebtoken")
router.post("/",[
    check("email","Email is not valid").isEmail(),
    check("password","You must enter your password").not().isEmpty(),
      check("password","You must be maximum 20 words").isLength({max:20}),

],async (req,res)=>{
    const errs=validationResult(req);
    if(!errs.isEmpty()){
        return res.status(400).send({errors:errs.array()})
    }
    var {email,password}=req.body
    var [rows]=await db.query("select id,password from users where email=?",[email])
    if(rows.length==0)
    {
        return res.status(400).json({errors:[{msg:"Invalid credentials"}]})
    }
    var userDatabase=rows[0]
    var correctpassword=await bcrypt.compare(password,userDatabase.password)
    if(!correctpassword){
         return res.status(400).json({errors:[{msg:"Invalid credentials"}]})
    }
    const payload={
        id:userDatabase.id
    }
    await jwt.sign(payload,"YOUR_SECRET_KEY",{expiresIn:360000},(err,token)=>{
          res.cookie("token", token, {
            httpOnly: true,
            maxAge: 60 * 60 * 1000,
            sameSite: "lax"
            
        });
         return res.json({
    success: true,
    msg: "User Has Successfully Logged in"
});
    })
 
})

module.exports=router