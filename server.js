import express from 'express'
import cors from 'cors'
import { connectDB } from './config/db.js'
import foodRouter from './routes/foodRoute.js'
import userRouter from './routes/userRoute.js';
import 'dotenv/config';
import cartRouter from './routes/cartRoute.js';
import orderRouter from './routes/orderRoute.js';
import { webhook } from './controllers/orderController.js';
import corsMiddleware from './middleware/corsMiddleware.js';

//app config
const app = express()
// Use env PORT if set, otherwise default to 5000
const port = process.env.PORT || 5000

// middleware
// Increase body size limit for JSON (50MB)
app.use(express.json({
  limit: '50mb',
  verify: (req, _res, buf) => {
    req.rawBody = buf;
  },
}));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
// Simple, global CORS for development
app.use(corsMiddleware);

//db connection
connectDB();

// api endpoints
app.use("/api/food",foodRouter)
app.use("/images",express.static('uploads'))
app.use('/api/user', userRouter)
app.use('/api/cart', cartRouter)
app.use('/api/order', orderRouter)
app.post('/api/stripe/webhook', webhook)

app.get("/",(req,res)=>{
        res.send("API working")
})

app.listen(port,()=>{
    console.log(`Server started on http://localhost:${port}`)
})