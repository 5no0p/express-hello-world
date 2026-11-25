import express from 'express';

const app = express();
const port = 3000;

function error(status, msg){
    const err = new Error(msg)
    err.status = status
    return err
}

app.get('/', (req, res) => {
  res.send('Hello World!');
});

app.listen(port, () => {
  console.log(`Example app listening on port ${port}`);
});

app.use('/static', express.static('public'));