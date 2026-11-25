import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
export type ConsultaDocument = HydratedDocument<Consulta>;
@Schema({ timestamps: true })
export class Consulta {
  @Prop({ required: true, unique: true })
  codigoAtendimento!: string;
  @Prop({ required: true })
  pacientId!: Types.ObjectId;
  @Prop({ required: true })
  medicoId!: Types.ObjectId;
  @Prop({ required: true, min: 0 })
  valorCobrado!: number;
  @Prop({ enum: ['AGENDADA', 'REALIZADA', 'CANCELADA'], default: 'AGENDADA' })
  status!: string;
}
export const ConsultaSchema = SchemaFactory.createForClass(Consulta);
