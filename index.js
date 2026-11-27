import express from 'express';

const app = express();
const port = 3000;

const apiKeys = ['foo', 'bar', 'baz']
const repos = [
  { name: 'express', url: 'https://github.com/expressjs/express' },
  { name: 'stylus', url: 'https://github.com/learnboost/stylus' },
  { name: 'cluster', url: 'https://github.com/learnboost/cluster' }
];

const users = [
  { name: 'tobi' }
  , { name: 'loki' }
  , { name: 'jane' }
];

const userRepos = {
  tobi: [repos[0], repos[1]]
  , loki: [repos[1]]
  , jane: [repos[2]]
};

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
app.use('/api', function(req, res, next){
    const key = req.query['api-key']
    if(!key) return next(error(400, 'api key required'))
    if(apiKeys.indexOf(key) === -1 ) return next(error(401, 'invalid api key'))
    req.key = key
    next()
})

app.get('/api/users', (req, res) => {
    res.send(users)
})

app.get('/api/repos', function (req, res) {
  res.send(repos);
});

// example: http://localhost:3000/api/user/tobi/repos/?api-key=foo
app.get('/api/user/:name/repos', function(req, res, next){
  var name = req.params.name;
  var user = userRepos[name];

  if (user) res.send(user);
  else next();
});

app.use(function(err, req, res, next){
  // whatever you want here, feel free to populate
  // properties on `err` to treat it differently in here.
  res.status(err.status || 500);
  res.send({ error: err.message });
});

// our custom JSON 404 middleware. Since it's placed last
// it will be the last middleware called, if all others
// invoke next() and do not respond.
app.use(function(req, res){
  res.status(404);
  res.send({ error: "Sorry, can't find that" })
});