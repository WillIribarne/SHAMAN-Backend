// Crea el primer usuario Admin directamente en la base (el registro público no permite
// tipo "admin", a propósito). Usa la misma MONGO_URI del .env y el mismo modelo, así que la
// contraseña se hashea con el hook pre('save') igual que cualquier otro usuario.
//
// Uso (desde la raíz del repo):
//   npm run crear-admin -- <username> <mail> <password>
// Ejemplo:
//   npm run crear-admin -- admin admin@shaman.com unaClaveSegura123

import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import { Admin } from '../src/models/usuarioModel.js';

const [username, mail, password] = process.argv.slice(2);

if (!username || !mail || !password) {
  console.error('Uso: npm run crear-admin -- <username> <mail> <password>');
  process.exit(1);
}

try {
  await connectDB();
  const admin = await Admin.create({
    username,
    mail,
    password,
    nombre: 'Administrador',
    telefono: '-',
  });
  console.log(`Admin creado: ${admin.username} (${admin._id})`);
} catch (error) {
  // p.ej. username/mail repetido (código 11000) o contraseña de menos de 8 caracteres
  console.error('No se pudo crear el admin:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
