import { Router } from "express";

const router = Router();


router.get('/', (req, res) => {
    return res.json({status:'server works fine'})
});

export default router