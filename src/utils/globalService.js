import mongoose from 'mongoose';
import { crearError } from './crearError.js';

export const obtenerTodos = async (Modelo, filtro = {}) => {
    return Modelo.find(filtro);
};

// "filtro" permite que cada recurso aplique su regla de baja lógica (p.ej. no devolver los
// eliminados), igual que hacen los listados con obtenerTodos.
export const obtenerPorId = async (Modelo, id, filtro = {}) => {
    if (!mongoose.isValidObjectId(id)) throw crearError('ID inválido', 400);
    const doc = await Modelo.findOne({ _id: id, ...filtro });
    if (!doc) throw crearError('No encontrado', 404);
    return doc;
};

/*export const modificar = async (Modelo, id, datos) => {
    if (!mongoose.isValidObjectId(id)) throw crearError('ID inválido', 400);
    const doc = await Modelo.findByIdAndUpdate(id, datos, { returnDocument: 'after' });
    if (!doc) throw crearError('No encontrado', 404);
    return doc;
};*/

export const eliminar = async (Modelo, id, estadoActivo, estadoEliminado) => {
    if (!mongoose.isValidObjectId(id)) throw crearError('ID inválido', 400);
    const doc = await Modelo.findOneAndUpdate(
        { _id: id, estado: estadoActivo },
        { estado: estadoEliminado },
        { returnDocument: 'after' }
    );
    if (!doc) throw crearError('No encontrado o ya eliminado', 404);
    return doc;
};