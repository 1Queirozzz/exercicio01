import {
  IsMongoId,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';

export class CreateConsultaDto {
  @IsString()
  codigoAtendimento!: string;

  @IsMongoId()
  pacienteId!: string;

  @IsMongoId()
  medicoId!: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  valorCobrado!: number;

  @IsOptional()
  @IsIn(['Agendada', 'Realizada', 'Cancelada'])
  status?: string;
}
