import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
export type ConsultaDocument = HydratedDocument<Consulta>;
@Schema({ timestamps: true })
export class Consulta {
  @Prop({ required: true, unique: true })
  codigoAtendimento!: string;
  @Prop({ required: true })
  pacienteId!: Types.ObjectId;
  @Prop({ required: true })
  medicoId!: Types.ObjectId;
  @Prop({ required: true, min: 0 })
  valorCobrado!: number;
  @Prop({ enum: ['Agendada', 'Realizada', 'Cancelada'], default: 'Agendada' })
  status!: string;
  @Prop({ trim: true })
  observacoesMedicas!: string;
  @Prop({ type: Date, default: null })
  deletedAt!: Date | null;
}
export const ConsultaSchema = SchemaFactory.createForClass(Consulta);
