const express=require("express")
const router=express.Router()
const authenticate_user=require("../middleweres/authenticate_user")
const db=require("../database")
router.get("/",authenticate_user,async (req,res)=>{
    id=req.user.id
    let [rows]=await db.query("select first_name,last_name from users where id=?",[id])
    res.json(rows[0])
})

module.exports=router