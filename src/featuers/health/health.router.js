import app from '../../app'

app.get('/', (req, res) => {
    return res.text('server works fine')
})