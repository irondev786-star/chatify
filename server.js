const db=require("./database")
const express=require("express")
const app=express()
const path=require("path")
const cookieParser = require("cookie-parser");
const authenticate_user=require("./middleweres/authenticate_user")
const http=require("http")
const {Server}=require("socket.io")
app.use(cookieParser());

let server=http.createServer(app)
const io=new Server(server)

io.on("connection",(socket)=>{
    socket.on("msg",async (message)=>{
        console.log(message)
        db.query("insert into chat(message,written_by) values(?,?)",[message.Message,message.sentBy])
        io.emit("msg",message)
    })
})


app.use(express.json());
app.get("/",async (req,res)=>{
     res.sendFile(path.join(__dirname, "public", "index.html"));

})
app.get("/chat", authenticate_user,(req, res) => {
    res.sendFile(path.join(__dirname, "public", "chat.html"));
});
app.use("/SignIn",require("./routes/SignIn"))
app.use("/LogIn",require("./routes/LogIn"))
app.use("/user",require("./routes/profile"))
app.use("/chats",require("./routes/chat"))
const port=5000;
server.listen(port,()=>{
    console.log({
        "host":process.env.host,
        "user":process.env.user,
        "password":process.env.password,
        "database":process.env.database,
    });
})