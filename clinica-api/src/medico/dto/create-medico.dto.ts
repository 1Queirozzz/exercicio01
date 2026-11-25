import { IsNumber, IsString } from 'class-validator';

export class CreateMedicoDto {
  @IsString()
  crm!: string;

  @IsString()
  nome!: string;

  @IsString()
  especialidade!: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  valorConsulta!: number;
}
