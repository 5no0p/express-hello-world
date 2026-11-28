import bcrypt from 'bcrypt'

const users = []

export async function findUserByEmail(email) {
    return users.find((u) => u.email === email)
}

export async function createUser({email, password, name}) {
    const hashedpassword = await bcrypt.hash(password, 12);
    const user = { id: crypto.randomUUID(), email, password: hashedpassword, name};
    users.push(user);
    return user;
}

export async function verifyPassword(planPassword, hashedPassword) {
    return bcrypt.compare(planPassword, hashedPassword);
}